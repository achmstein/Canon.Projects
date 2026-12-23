using Canon.Projects.Domain.Settings;

namespace Canon.Projects.Domain.Sites;

public sealed record TrancheMetrics(
    Stage Stage,
    decimal Share,
    decimal Amount,
    /// <summary>Whether what the amount is worked out from has been entered. The amount is 0 until then.</summary>
    bool AmountKnown,
    PaymentStatus Status,
    DateOnly? RequestedOn,
    DateOnly? PaidOn,
    string? ChequeNumber,
    int? DaysWaiting,
    /// <summary>Why the cheque cannot be requested today. None once it is requested or paid.</summary>
    StageBlocker Blocker,
    /// <summary>The day the stage falls due, where that is a date and the stage is not started.</summary>
    DateOnly? DueOn);

public sealed record SiteMetrics(
    decimal Total,
    IReadOnlyList<TrancheMetrics> Tranches,
    decimal Paid,
    decimal Requested,
    decimal NotRequested,
    decimal Remaining,
    Stage? PaidStage,
    Stage? NextStage,
    SitePhase Phase,
    DateOnly? LastPaidOn,
    int? DaysSinceLastPayment,
    IReadOnlyList<SiteAlert> Alerts,
    IReadOnlyList<TrancheMetrics> AcTranches);

public static class SiteCalculator
{
    public static readonly Stage[] Stages = Site.Stages;

    public static SiteMetrics Calculate(Site site, SystemSettings settings, DateOnly today, bool isDuplicate = false)
    {
        var amounts = ContractorAmounts(site, settings);
        // Until the final invoice is in, the total is what is known of it: the 60% of the estimate.
        var total = site.FinalInvoice ?? amounts.Values.Sum(a => a ?? 0m);

        var tranches = Tranches(site, PaymentTrack.Contractor, s => amounts[s], settings.ShareFor, today);
        var acTranches = Tranches(site, PaymentTrack.AirConditioning,
            s => site.AcUnits > 0 ? Math.Round(site.AcUnits * Site.AcShare(s), 2) : null, Site.AcShare, today);

        var paid = tranches.Where(t => t.Status == PaymentStatus.Paid).Sum(t => t.Amount);
        var requested = tranches.Where(t => t.Status == PaymentStatus.Requested).Sum(t => t.Amount);
        var notRequested = tranches.Where(t => t.Status == PaymentStatus.NotRequested).Sum(t => t.Amount);

        Stage? paidStage = null;
        foreach (var t in tranches)
            if (t.Status == PaymentStatus.Paid) paidStage = t.Stage;
        Stage? nextStage = tranches.FirstOrDefault(t => t.Status != PaymentStatus.Paid)?.Stage;

        var phase =
            nextStage is null ? SitePhase.Completed
            : tranches.Any(t => t.Status == PaymentStatus.Requested) ? SitePhase.AwaitingCheque
            : paidStage is not null ? SitePhase.InProgress
            : SitePhase.NotStarted;

        var lastPaidOn = tranches.Where(t => t.PaidOn is not null).Max(t => t.PaidOn);
        int? daysSincePayment = lastPaidOn is { } last ? Math.Max(0, today.DayNumber - last.DayNumber) : null;
        // A site with no payment yet counts from the day it was added.
        var idleSince = lastPaidOn ?? DateOnly.FromDateTime(site.Created.LocalDateTime);
        var idleDays = today.DayNumber - idleSince.DayNumber;

        var alerts = new List<SiteAlert>();
        if (tranches.Any(t => t.DaysWaiting > settings.ChequeOverdueDays)) alerts.Add(SiteAlert.ChequeOverdue);
        if (tranches.FirstOrDefault(t => t.Status != PaymentStatus.Paid) is { Status: PaymentStatus.NotRequested, Blocker: StageBlocker.None })
            alerts.Add(SiteAlert.ChequeDue);
        if ((phase is SitePhase.NotStarted or SitePhase.InProgress) && site.Created != default && idleDays > settings.NoProgressDays)
            alerts.Add(SiteAlert.NoProgress);
        // The contractor submits the final invoice once the device is installed and operating.
        if (site.FinalInvoice is null && (site.InstalledOn is not null || site.IsDelivered || site.Payment80.Status != PaymentStatus.NotRequested))
            alerts.Add(SiteAlert.MissingInvoice);
        if (isDuplicate) alerts.Add(SiteAlert.Duplicate);
        if (site.EpoxySupply == EpoxySupply.OnUs && site.EpoxyQuantity is null) alerts.Add(SiteAlert.EpoxyQuantityMissing);

        return new SiteMetrics(total, tranches, paid, requested, notRequested, total - paid, paidStage, nextStage, phase,
            lastPaidOn, daysSincePayment, alerts, acTranches);
    }

    /// <summary>
    /// What each of the contractor's cheques is for, or null while it cannot be known. The 60% is a share of
    /// the preliminary estimate before tax. Each later cheque brings what was paid up to its stage's
    /// percentage of the final invoice, so the 80% also settles the difference between the two papers.
    /// Cheques are in whole pounds, rounded down; the last one takes what is left.
    /// A site with no estimate entered takes every stage as a plain share of the final invoice.
    /// </summary>
    private static Dictionary<Stage, decimal?> ContractorAmounts(Site site, SystemSettings settings)
    {
        if (site.PreliminaryEstimate is not { } estimate)
            return Stages.ToDictionary(s => s, s => site.FinalInvoice is { } f ? Math.Round(f * settings.ShareFor(s), 2) : (decimal?)null);

        var first = Math.Floor(estimate * settings.ShareFor(Stage.S60));
        var amounts = new Dictionary<Stage, decimal?> { [Stage.S60] = first };
        var (paid, share) = (first, settings.ShareFor(Stage.S60));
        foreach (var stage in Stages.Where(s => s != Stage.S60))
        {
            if (site.FinalInvoice is not { } final)
            {
                amounts[stage] = null;
                continue;
            }
            share += settings.ShareFor(stage);
            var due = stage == Stage.S100 ? final - paid : Math.Floor(final * share - paid);
            // An estimate far above the final invoice can leave nothing due at a stage.
            var amount = Math.Max(0m, due);
            amounts[stage] = amount;
            paid += amount;
        }
        return amounts;
    }

    private static List<TrancheMetrics> Tranches(Site site, PaymentTrack track, Func<Stage, decimal?> amountOf, Func<Stage, decimal> shareOf, DateOnly today) =>
        Site.StagesOf(track)
            .Select(s =>
            {
                var p = site.Payment(track, s);
                var amount = amountOf(s);
                int? waiting = p is { Status: PaymentStatus.Requested, RequestedOn: { } on } ? Math.Max(0, today.DayNumber - on.DayNumber) : null;
                var open = p.Status == PaymentStatus.NotRequested;
                return new TrancheMetrics(s, shareOf(s), amount ?? 0m, amount is not null, p.Status, p.RequestedOn, p.PaidOn, p.ChequeNumber, waiting,
                    open ? site.BlockerFor(track, s, today) : StageBlocker.None, open ? site.DueOn(track, s) : null);
            })
            .ToList();

    public static string DuplicateKey(string contractorName, string siteName, string contractNumber) =>
        $"{Normalize(contractorName)}|{Normalize(siteName)}|{Normalize(contractNumber)}";

    public static string Normalize(string? value) =>
        string.Join(' ', (value ?? "").Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries))
            .Replace('\\', '/')
            .Replace('أ', 'ا').Replace('إ', 'ا').Replace('آ', 'ا')
            .Replace('ى', 'ي').Replace('ة', 'ه')
            .ToLowerInvariant();

    public static HashSet<Guid> FindDuplicates(IEnumerable<Site> sites)
    {
        var result = new HashSet<Guid>();
        foreach (var group in sites.GroupBy(s => DuplicateKey(s.Contractor?.Name ?? s.ContractorId?.ToString() ?? "", s.Name, s.ContractNumber)))
            if (group.Count() > 1)
                foreach (var s in group) result.Add(s.Id);
        return result;
    }
}
