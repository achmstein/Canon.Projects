using Canon.Projects.Application.Common.Interfaces;
using Canon.Projects.Application.Common.Security;
using Canon.Projects.Application.Epoxy;
using Canon.Projects.Application.Sites;
using Canon.Projects.Domain.Sites;

namespace Canon.Projects.Application.Dashboard;

public sealed record Totals(
    int Sites,
    decimal Total,
    decimal Paid,
    decimal Requested,
    decimal NotRequested,
    int Completed,
    int Delivered,
    int ChequesWaiting,
    decimal PaidThisMonth,
    int NeedsFollowUp);

public sealed record ContractorSummary(Guid Id, string Name, int Sites, decimal Total, decimal Paid, decimal Requested, decimal Remaining, int NeedsFollowUp);

public sealed record StageSummary(int Stage, decimal Share, decimal Total, decimal Paid, decimal Requested);

public sealed record AlertCount(SiteAlert Alert, int Sites);

public sealed record PhaseCount(SitePhase Phase, int Sites);

/// <summary>A cheque in flight (requested, waiting) or just issued.</summary>
public sealed record ChequeItem(Guid SiteId, string SiteName, string ContractorName, int Stage, decimal Amount, DateOnly? On, int? Days);

public sealed record DashboardDto(
    Totals Totals,
    IReadOnlyList<PhaseCount> Phases,
    IReadOnlyList<AlertCount> Alerts,
    IReadOnlyList<ContractorSummary> Contractors,
    IReadOnlyList<StageSummary> Stages,
    IReadOnlyList<ChequeItem> Waiting,
    IReadOnlyList<ChequeItem> RecentlyPaid,
    EpoxySummary Epoxy);

[Authorize]
public record GetDashboardQuery : IRequest<DashboardDto>;

public class GetDashboardQueryHandler(SiteViews views, IApplicationDbContext db) : IRequestHandler<GetDashboardQuery, DashboardDto>
{
    public async Task<DashboardDto> Handle(GetDashboardQuery request, CancellationToken cancellationToken)
    {
        var all = await views.AllAsync(cancellationToken);
        var settings = await views.SettingsAsync(cancellationToken);
        var today = views.Today;
        var monthStart = new DateOnly(today.Year, today.Month, 1);

        static bool FollowUp(SiteView v) => v.Metrics.Alerts.Any(a => a is SiteAlert.ChequeOverdue or SiteAlert.NoProgress);

        var cheques = all.SelectMany(v => v.Metrics.Tranches.Select(t => (View: v, Tranche: t))).ToList();
        ChequeItem Item((SiteView View, TrancheMetrics Tranche) x, DateOnly? on, int? days) =>
            new(x.View.Site.Id, x.View.Site.Name, x.View.Site.Contractor?.Name ?? "", (int)x.Tranche.Stage, x.Tranche.Amount, on, days);

        var waiting = cheques
            .Where(x => x.Tranche.Status == PaymentStatus.Requested)
            .OrderByDescending(x => x.Tranche.DaysWaiting ?? int.MaxValue)
            .Select(x => Item(x, x.Tranche.RequestedOn, x.Tranche.DaysWaiting))
            .ToList();

        var recentlyPaid = cheques
            .Where(x => x.Tranche.PaidOn is not null)
            .OrderByDescending(x => x.Tranche.PaidOn)
            .Take(8)
            .Select(x => Item(x, x.Tranche.PaidOn, today.DayNumber - x.Tranche.PaidOn!.Value.DayNumber))
            .ToList();

        var totals = new Totals(
            all.Count,
            all.Sum(v => v.Metrics.Total),
            all.Sum(v => v.Metrics.Paid),
            all.Sum(v => v.Metrics.Requested),
            all.Sum(v => v.Metrics.NotRequested),
            all.Count(v => v.Metrics.Phase == SitePhase.Completed),
            all.Count(v => v.Site.IsDelivered),
            waiting.Count,
            cheques.Where(x => x.Tranche.PaidOn >= monthStart).Sum(x => x.Tranche.Amount),
            all.Count(FollowUp));

        var phases = Enum.GetValues<SitePhase>().Select(p => new PhaseCount(p, all.Count(v => v.Metrics.Phase == p))).ToList();
        var alerts = Enum.GetValues<SiteAlert>().Select(a => new AlertCount(a, all.Count(v => v.Metrics.Alerts.Contains(a)))).ToList();

        var contractors = all.Where(v => v.Site.Contractor is not null).GroupBy(v => (ContractorId: v.Site.Contractor!.Id, v.Site.Contractor.Name))
            .Select(g => new ContractorSummary(g.Key.ContractorId, g.Key.Name, g.Count(),
                g.Sum(v => v.Metrics.Total), g.Sum(v => v.Metrics.Paid), g.Sum(v => v.Metrics.Requested),
                g.Sum(v => v.Metrics.Remaining), g.Count(FollowUp)))
            .OrderByDescending(c => c.Remaining).ThenBy(c => c.Name)
            .ToList();

        var stages = SiteCalculator.Stages.Select(stage =>
        {
            var tranches = all.Select(v => v.Metrics.Tranches.Single(t => t.Stage == stage)).ToList();
            return new StageSummary((int)stage, settings.ShareFor(stage), tranches.Sum(t => t.Amount),
                tranches.Where(t => t.Status == PaymentStatus.Paid).Sum(t => t.Amount),
                tranches.Where(t => t.Status == PaymentStatus.Requested).Sum(t => t.Amount));
        }).ToList();

        var received = (await db.EpoxyReceipts.AsNoTracking().Select(r => r.Quantity).ToListAsync(cancellationToken)).Sum();
        var used = all.Where(v => v.Site.EpoxySupply == EpoxySupply.OnUs).Sum(v => v.Site.EpoxyQuantity ?? 0);

        return new DashboardDto(totals, phases, alerts, contractors, stages, waiting, recentlyPaid, EpoxySummary.From(settings, received, used));
    }
}
