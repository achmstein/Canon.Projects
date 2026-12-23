using Canon.Projects.Application.Common.AuditLog;
using Canon.Projects.Domain.Contractors;
using Canon.Projects.Domain.Engineers;
using Canon.Projects.Domain.Sites;
using Canon.Projects.Infrastructure.Data;

namespace Canon.Projects.Infrastructure.Import;

public sealed class InitialImporter(ApplicationDbContext db, TimeProvider clock)
{
    public async Task<ImportSummary> ImportAsync(string path, bool replace, CancellationToken ct = default)
    {
        if (await db.Sites.AnyAsync(ct) && !replace)
            throw new InvalidOperationException("The database already has sites. Use --replace to wipe them and import again.");

        var today = DateOnly.FromDateTime(clock.GetLocalNow().DateTime);
        ParsedWorkbook parsed;
        await using (var stream = File.OpenRead(path))
            parsed = WorkbookReader.Read(stream, today);

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        db.SuppressAudit = true;
        try
        {
            if (replace)
            {
                await db.Sites.ExecuteDeleteAsync(ct);
                await db.Contractors.ExecuteDeleteAsync(ct);
                await db.Engineers.ExecuteDeleteAsync(ct);
            }

            var (paid, requested) = (0, 0);
            var contractors = new Dictionary<string, Contractor>();
            var engineers = new Dictionary<string, Engineer>();
            var order = new Dictionary<Contractor, int>();

            foreach (var row in parsed.Rows)
            {
                var cKey = SiteCalculator.Normalize(row.ContractorName);
                if (!contractors.TryGetValue(cKey, out var contractor))
                {
                    contractor = new Contractor { Name = row.ContractorName, Alias = row.ContractorAlias };
                    contractors[cKey] = contractor;
                    db.Contractors.Add(contractor);
                }

                Engineer? engineer = null;
                if (row.EngineerName is { } en)
                {
                    var eKey = SiteCalculator.Normalize(en);
                    if (!engineers.TryGetValue(eKey, out engineer))
                    {
                        engineer = new Engineer { Name = en };
                        engineers[eKey] = engineer;
                        db.Engineers.Add(engineer);
                    }
                }

                order[contractor] = order.GetValueOrDefault(contractor) + 1;
                var site = new Site
                {
                    Contractor = contractor,
                    Engineer = engineer,
                    Name = row.SiteName,
                    ContractNumber = row.ContractNumber,
                    LeadGlass = row.LeadGlass,
                    AcUnits = row.AcUnits,
                    FinalInvoice = row.FinalInvoice,
                    IsDelivered = row.Delivered || row.Stages[^1].Date is not null,
                    SortOrder = order[contractor],
                };
                foreach (var cell in row.Stages)
                {
                    if (cell.Red && cell.HasText)
                    {
                        site.RestorePayment(cell.Stage, PaymentStatus.Requested, cell.Date, null);
                        requested++;
                    }
                    else if (cell.Date is { } paidOn)
                    {
                        site.RestorePayment(cell.Stage, PaymentStatus.Paid, null, paidOn);
                        paid++;
                    }
                }
                // The sheet keeps no inspection or preparation: a site with a cheque or handed over is past them.
                site.PreparationWaived = site.IsDelivered || Site.Stages.Any(s => site.Payment(s).Status != PaymentStatus.NotRequested);
                db.Sites.Add(site);

                var dates = row.Stages.Select(c => c.Date).ToArray();
                if (!InOrder(dates))
                    parsed.Issues.Add(new(row.Sheet, row.Row, "60–100%", "Stage dates are not in order"));
                var started = row.Stages.Select(c => c.Red || c.Date is not null).ToArray();
                if (started.SkipWhile(s => s).Any(s => s))
                    parsed.Issues.Add(new(row.Sheet, row.Row, "60–100%", "A later stage is filled while an earlier one is empty"));
            }

            await db.SaveChangesAsync(ct);

            db.AuditLogEntries.Add(new AuditLogEntry
            {
                At = clock.GetUtcNow(),
                EntityType = "Import",
                Action = "Imported",
                Label = $"{Path.GetFileName(path)}: {parsed.Rows.Count} sites, {contractors.Count} contractors, {engineers.Count} engineers",
            });
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            return new ImportSummary(contractors.Count, engineers.Count, parsed.Rows.Count, paid, requested,
                parsed.Rows.Count(r => r.Delivered), parsed.Issues);
        }
        finally
        {
            db.SuppressAudit = false;
        }
    }

    private static bool InOrder(params DateOnly?[] dates)
    {
        DateOnly? previous = null;
        foreach (var d in dates)
        {
            if (d is null) continue;
            if (previous is not null && d < previous) return false;
            previous = d;
        }
        return true;
    }
}
