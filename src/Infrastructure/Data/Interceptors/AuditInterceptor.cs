using System.Globalization;
using System.Text.Json;
using Canon.Projects.Application.Common.AuditLog;
using Canon.Projects.Application.Common.Interfaces;
using Canon.Projects.Domain.Common;
using Canon.Projects.Domain.Settings;
using Canon.Projects.Domain.Sites;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace Canon.Projects.Infrastructure.Data.Interceptors;

public class AuditInterceptor(IUser user, TimeProvider clock) : SaveChangesInterceptor
{
    private static readonly HashSet<string> Ignored = ["Created", "LastModified", "Version", "Id", "SortOrder"];

    public override InterceptionResult<int> SavingChanges(DbContextEventData eventData, InterceptionResult<int> result)
    {
        Stamp(eventData.Context);
        return base.SavingChanges(eventData, result);
    }

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(DbContextEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default)
    {
        Stamp(eventData.Context);
        return base.SavingChangesAsync(eventData, result, cancellationToken);
    }

    private void Stamp(DbContext? context)
    {
        if (context is null) return;
        var now = clock.GetUtcNow();

        foreach (var entry in context.ChangeTracker.Entries<Site>())
        {
            if (entry.State == EntityState.Added)
            {
                entry.Entity.Created = now;
                entry.Entity.LastModified = now;
            }
            else if (entry.State == EntityState.Modified)
            {
                entry.Entity.LastModified = now;
                entry.Entity.Version++;
            }
        }

        if (context is ApplicationDbContext { SuppressAudit: true }) return;

        var entries = context.ChangeTracker.Entries()
            .Where(e => e.Entity is BaseEntity or SystemSettings
                        && e.State is EntityState.Added or EntityState.Modified or EntityState.Deleted)
            .ToList();

        foreach (var entry in entries)
        {
            var changes = entry.State == EntityState.Modified ? Describe(entry) : null;
            if (entry.State == EntityState.Modified && changes!.Count == 0) continue;

            context.Add(new AuditLogEntry
            {
                At = now,
                UserName = user.UserName,
                EntityType = entry.Metadata.ClrType.Name,
                EntityId = entry.Entity is BaseEntity b ? b.Id : Guid.Empty,
                Action = entry.State switch
                {
                    EntityState.Added => "Created",
                    EntityState.Deleted => "Deleted",
                    _ => "Updated",
                },
                Label = entry.Entity switch
                {
                    Site s => s.Name,
                    Domain.Contractors.Contractor c => c.Name,
                    Domain.Engineers.Engineer e => e.Name,
                    _ => null,
                },
                Changes = changes is { Count: > 0 } ? JsonSerializer.Serialize(changes) : null,
            });
        }
    }

    private static Dictionary<string, string?[]> Describe(EntityEntry entry)
    {
        var changes = new Dictionary<string, string?[]>();
        foreach (var p in entry.Properties)
        {
            if (!p.IsModified || Ignored.Contains(p.Metadata.Name)) continue;
            if (Equals(p.OriginalValue, p.CurrentValue)) continue;
            changes[p.Metadata.Name] = [Format(p.OriginalValue), Format(p.CurrentValue)];
        }
        // A stage's cheque is a complex property of the site: recorded as e.g. "Payment80.Status".
        foreach (var complex in entry.ComplexProperties)
            foreach (var p in complex.Properties)
            {
                if (!p.IsModified || Equals(p.OriginalValue, p.CurrentValue)) continue;
                changes[$"{complex.Metadata.Name}.{p.Metadata.Name}"] = [Format(p.OriginalValue), Format(p.CurrentValue)];
            }
        return changes;
    }

    private static string? Format(object? value) => value switch
    {
        null => null,
        DateOnly d => d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
        bool b => b ? "true" : "false",
        IEnumerable<string> list => string.Join(" · ", list) is { Length: > 0 } joined ? joined : null,
        IFormattable f => f.ToString(null, CultureInfo.InvariantCulture),
        _ => value.ToString(),
    };
}
