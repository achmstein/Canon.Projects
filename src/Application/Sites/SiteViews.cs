using Canon.Projects.Application.Common.Interfaces;
using Canon.Projects.Application.Common.Security;
using Canon.Projects.Domain.Settings;
using Canon.Projects.Domain.Sites;

namespace Canon.Projects.Application.Sites;

public sealed record SiteView(Site Site, SiteMetrics Metrics);

public sealed class SiteViews(IApplicationDbContext db, TimeProvider clock, SiteScope scope)
{
    public DateOnly Today => DateOnly.FromDateTime(clock.GetLocalNow().DateTime);

    public Task<SystemSettings> SettingsAsync(CancellationToken ct) =>
        db.Settings.AsNoTracking().SingleAsync(ct);

    public async Task<List<SiteView>> AllAsync(CancellationToken ct, Guid? contractorId = null)
    {
        var settings = await SettingsAsync(ct);
        var all = await db.Sites.AsNoTracking()
            .Include(s => s.Contractor)
            .Include(s => s.Engineer)
            .ToListAsync(ct);

        var duplicates = SiteCalculator.FindDuplicates(all);
        var today = Today;
        var engineer = await scope.EngineerAsync();
        return all
            .Where(s => engineer is null || s.EngineerId == engineer)
            .Where(s => contractorId is null || s.ContractorId == contractorId)
            .OrderBy(s => s.Contractor?.Name).ThenBy(s => s.SortOrder)
            .Select(s => new SiteView(s, SiteCalculator.Calculate(s, settings, today, duplicates.Contains(s.Id))))
            .ToList();
    }

    public async Task<SiteView> OneAsync(Guid id, CancellationToken ct)
    {
        var site = await db.Sites.AsNoTracking()
            .Include(s => s.Contractor)
            .Include(s => s.Engineer)
            .SingleOrDefaultAsync(s => s.Id == id, ct);
        if (site is null) throw new NotFoundException(nameof(Site), id);
        await scope.CheckAsync(site);

        var siblings = await db.Sites.AsNoTracking()
            .Where(s => s.ContractorId == site.ContractorId && s.Id != id)
            .Select(s => new { s.Name, s.ContractNumber })
            .ToListAsync(ct);
        var contractor = site.Contractor?.Name ?? "";
        var key = SiteCalculator.DuplicateKey(contractor, site.Name, site.ContractNumber);
        var isDuplicate = siblings.Any(s => SiteCalculator.DuplicateKey(contractor, s.Name, s.ContractNumber) == key);

        return new SiteView(site, SiteCalculator.Calculate(site, await SettingsAsync(ct), Today, isDuplicate));
    }
}
