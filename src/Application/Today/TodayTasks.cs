using Canon.Projects.Application.Epoxy;
using Canon.Projects.Application.Sites;
using Canon.Projects.Domain.Epoxy;
using Canon.Projects.Domain.Settings;
using Canon.Projects.Domain.Sites;

namespace Canon.Projects.Application.Today;

/// <summary>What a task asks of the user. Each kind opens its own short flow in the app.</summary>
public enum TaskKind
{
    /// <summary>A requested cheque has waited longer than the allowed days: chase it, or record it arrived.</summary>
    ChequeOverdue,
    /// <summary>A stage's condition is met and its cheque is not requested yet.</summary>
    RequestCheque,
    /// <summary>The next cheque waits for the hand-over: was the site handed over?</summary>
    ConfirmHandover,
    /// <summary>The site was not inspected yet, and its 60% cheque waits for the steps after that.</summary>
    RecordInspection,
    /// <summary>The 60% cheque and the preparation wait for the drawings and the client's approval of them.</summary>
    FinishDrawings,
    /// <summary>The drawings are approved, and the 60% cheque waits for the contractor and the estimate.</summary>
    RecordContractor,
    /// <summary>The installation waits for the site preparation to be finished. It goes on whatever the 60% cheque waits for.</summary>
    FinishPreparation,
    /// <summary>The site is finished: the device and the third-party items it needs are to be brought in.</summary>
    RecordEntry,
    /// <summary>The next cheque waits for the hand-over, which waits for the device's serial number and warranty.</summary>
    RecordInstallation,
    /// <summary>The 100% cheques of a contract wait for our money from Japan. One task per contract.</summary>
    RecordFunds,
    /// <summary>The air conditioning 90% cheque waits for the units to be supplied and installed.</summary>
    RecordAcInstall,
    /// <summary>The site takes epoxy from our stores, and the quantity is not recorded.</summary>
    EpoxyQuantity,
    /// <summary>The epoxy stock is low, empty or short.</summary>
    EpoxyStock,
    /// <summary>An epoxy delivery's supplier cheque is due and not requested yet. Once requested, it waits like any cheque.</summary>
    EpoxyCheque,
    /// <summary>No cheque has moved on the site for longer than the allowed days.</summary>
    NoProgress,
    /// <summary>A requested cheque, still within the allowed days.</summary>
    ChequeWaiting,
    /// <summary>The contractor's 90% falls due within the coming days.</summary>
    Stage90Soon,
    /// <summary>The final invoice is not known yet: due now that the device is installed, else only good to have.</summary>
    MissingInvoice,
}

/// <summary>How soon a task needs the user: now, it waits on others, or it is coming up.</summary>
public enum TaskUrgency
{
    Now,
    Waiting,
    Soon,
}

/// <summary>One thing to do. Which fields are set depends on the kind.</summary>
public sealed record TodayTask(
    TaskKind Kind,
    TaskUrgency Urgency,
    Guid? SiteId = null,
    Guid? ReceiptId = null,
    string? SiteName = null,
    string? ContractorName = null,
    string? ContractNumber = null,
    int? Stage = null,
    PaymentTrack Track = PaymentTrack.Contractor,
    /// <summary>The cheque's amount, when known.</summary>
    decimal? Amount = null,
    /// <summary>Days waited (cheques), or since the delivery (epoxy).</summary>
    int? Days = null,
    DateOnly? DueOn = null,
    /// <summary>How many sites the task covers (money from Japan, one task per contract).</summary>
    int? Count = null,
    /// <summary>The epoxy balance, for the stock task.</summary>
    decimal? Quantity = null,
    /// <summary>Who the cheque is paid to, when it is not the contractor (A/C or epoxy supplier).</summary>
    string? Payee = null,
    /// <summary>What the user last said about it: why the site is not handed over yet.</summary>
    string? Note = null);

/// <summary>
/// Works out the day's tasks from the rules the sites already follow: the stage conditions
/// (<see cref="StageBlocker"/>), the alerts, and the epoxy stock and supplier cheques.
/// </summary>
public static class TodayTasks
{
    /// <summary>How many days ahead a stage falling due shows as "coming up".</summary>
    public const int SoonDays = 14;

    public static List<TodayTask> Build(
        IReadOnlyList<SiteView> views,
        IReadOnlyList<EpoxyReceipt> receipts,
        EpoxySummary epoxy,
        SystemSettings settings,
        DateOnly today)
    {
        var tasks = new List<TodayTask>();
        var funds = new List<(SiteView View, int Waited)>();

        foreach (var view in views)
        {
            var (site, m) = (view.Site, view.Metrics);
            var siteTasks = new List<TodayTask>();
            TodayTask For(TaskKind kind, TaskUrgency urgency) =>
                new(kind, urgency, site.Id, SiteName: site.Name, ContractorName: site.Contractor?.Name, ContractNumber: site.ContractNumber);

            var handover = false;
            void Scan(PaymentTrack track, IReadOnlyList<TrancheMetrics> tranches, string? payee)
            {
                foreach (var t in tranches.Where(t => t.Status == PaymentStatus.Requested))
                {
                    var late = t.DaysWaiting > settings.ChequeOverdueDays;
                    siteTasks.Add(For(late ? TaskKind.ChequeOverdue : TaskKind.ChequeWaiting, late ? TaskUrgency.Now : TaskUrgency.Waiting) with
                    {
                        Stage = (int)t.Stage, Track = track, Amount = t.AmountKnown ? t.Amount : null, Days = t.DaysWaiting, DueOn = t.RequestedOn, Payee = payee,
                    });
                }

                var current = tranches.FirstOrDefault(t => t.Status != PaymentStatus.Paid);
                if (current is not { Status: PaymentStatus.NotRequested }) return;
                var stage = (int)current.Stage;
                // How long the stage has waited on the user: since its waiting period ended or the stage
                // before it was paid, whichever came last, else (the first stage) since the site
                // was received, or added.
                var paidBefore = tranches.Where(t => t.Stage < current.Stage).Max(t => t.PaidOn);
                var since = current.DueOn is { } d && d <= today && (paidBefore is null || d > paidBefore) ? d
                    : paidBefore
                      ?? (track == PaymentTrack.Contractor ? site.DrawingsDoneOn : null)
                      ?? DateOnly.FromDateTime(site.Created.LocalDateTime);
                var waited = Math.Max(0, today.DayNumber - since.DayNumber);
                switch (current.Blocker)
                {
                    case StageBlocker.None:
                        siteTasks.Add(For(TaskKind.RequestCheque, TaskUrgency.Now) with
                        {
                            Stage = stage, Track = track, Amount = current.AmountKnown ? current.Amount : null, Payee = payee, Days = waited,
                        });
                        break;
                    case StageBlocker.NotDrawn:
                        siteTasks.Add(For(site.InspectionPassed ? TaskKind.FinishDrawings : TaskKind.RecordInspection, TaskUrgency.Now) with { Days = waited });
                        break;
                    case StageBlocker.NoEstimate:
                        siteTasks.Add(For(TaskKind.RecordContractor, TaskUrgency.Now) with { Stage = stage, Days = waited });
                        break;
                    // The hand-over waits for the preparation and the device's entry, asked for on their own below.
                    case StageBlocker.NotDelivered when !site.EntryPassed:
                        break;
                    // Then for the installation: ask for that first.
                    case StageBlocker.NotDelivered when !handover && !site.InstallationPassed:
                        handover = true;
                        siteTasks.Add(For(TaskKind.RecordInstallation, TaskUrgency.Now) with { Days = waited, Note = site.HandoverHold });
                        break;
                    case StageBlocker.NotDelivered when !handover:
                        handover = true;
                        siteTasks.Add(For(TaskKind.ConfirmHandover, TaskUrgency.Now) with { Stage = stage, Track = track, Days = waited, Note = site.HandoverHold });
                        break;
                    case StageBlocker.WaitingPeriod when current.DueOn is { } due && due.DayNumber - today.DayNumber <= SoonDays:
                        siteTasks.Add(For(TaskKind.Stage90Soon, TaskUrgency.Soon) with
                        {
                            Stage = stage, Track = track, Amount = current.AmountKnown ? current.Amount : null, DueOn = due, Days = due.DayNumber - today.DayNumber,
                        });
                        break;
                    case StageBlocker.FundsNotReceived:
                        funds.Add((view, waited));
                        break;
                    // Part of the preparation: asked with it while that is open.
                    case StageBlocker.NotInstalled when site.PreparationPassed:
                        siteTasks.Add(For(TaskKind.RecordAcInstall, TaskUrgency.Now) with { Stage = stage, Track = track, Payee = payee, Days = waited });
                        break;
                }
            }

            Scan(PaymentTrack.Contractor, m.Tranches, null);
            // The air conditioning cheques start once its supplier is known.
            if (!string.IsNullOrWhiteSpace(site.AcSupplier))
                Scan(PaymentTrack.AirConditioning, m.AcTranches, site.AcSupplier);

            // The work does not wait for the 60% cheque: it goes on once the contractor and the estimate are recorded.
            if (site is { DrawingsPassed: true, ContractPassed: true, PreparationPassed: false })
                siteTasks.Add(For(TaskKind.FinishPreparation, TaskUrgency.Now) with
                {
                    Days = Math.Max(0, today.DayNumber - (site.DrawingsDoneOn ?? DateOnly.FromDateTime(site.Created.LocalDateTime)).DayNumber),
                });

            else if (site is { PreparationPassed: true, EntryPassed: false })
                siteTasks.Add(For(TaskKind.RecordEntry, TaskUrgency.Now) with
                {
                    Days = Math.Max(0, today.DayNumber - (site.PreparedOn ?? DateOnly.FromDateTime(site.Created.LocalDateTime)).DayNumber),
                });

            if (m.Alerts.Contains(SiteAlert.EpoxyQuantityMissing))
                siteTasks.Add(For(TaskKind.EpoxyQuantity, TaskUrgency.Now));
            // Nothing moving is worth saying only when there is nothing else to do on the site.
            if (m.Alerts.Contains(SiteAlert.NoProgress) && !siteTasks.Any(t => t.Urgency == TaskUrgency.Now) && !funds.Any(f => f.View == view))
                siteTasks.Add(For(TaskKind.NoProgress, TaskUrgency.Now) with { Days = m.DaysSinceLastPayment });
            if (m.Alerts.Contains(SiteAlert.MissingInvoice) && m.Phase != SitePhase.Completed)
                siteTasks.Add(For(TaskKind.MissingInvoice, site.InstalledOn is null ? TaskUrgency.Soon : TaskUrgency.Now));

            tasks.AddRange(siteTasks);
        }

        // Our money arrives once per contract: one question for all its sites.
        foreach (var group in funds.GroupBy(f => string.IsNullOrWhiteSpace(f.View.Site.ContractNumber) ? f.View.Site.Id.ToString() : f.View.Site.ContractNumber))
        {
            var first = group.First().View.Site;
            var single = group.Count() == 1;
            tasks.Add(new TodayTask(TaskKind.RecordFunds, TaskUrgency.Now, first.Id,
                SiteName: single ? first.Name : null,
                ContractorName: single ? first.Contractor?.Name : null,
                ContractNumber: first.ContractNumber,
                Stage: 100,
                Days: group.Max(f => f.Waited),
                Count: group.Count()));
        }

        if (epoxy.State != EpoxyState.Available)
            tasks.Add(new TodayTask(TaskKind.EpoxyStock, TaskUrgency.Now, Quantity: epoxy.Balance));

        foreach (var r in receipts.Where(r => r.HasSupplier && r.Quantity > 0 && r.Payment.Status != PaymentStatus.Paid))
        {
            var task = new TodayTask(TaskKind.EpoxyCheque, TaskUrgency.Now, ReceiptId: r.Id, Amount: r.Amount, Payee: r.Supplier, Quantity: r.Quantity, DueOn: r.Date);
            if (r.Payment.Status == PaymentStatus.NotRequested)
                tasks.Add(task with { Days = Math.Max(0, today.DayNumber - r.Date.DayNumber) });
            else
            {
                var days = Math.Max(0, today.DayNumber - (r.Payment.RequestedOn ?? r.Date).DayNumber);
                tasks.Add(days > settings.ChequeOverdueDays
                    ? task with { Kind = TaskKind.ChequeOverdue, Days = days, DueOn = r.Payment.RequestedOn }
                    : task with { Kind = TaskKind.ChequeWaiting, Urgency = TaskUrgency.Waiting, Days = days, DueOn = r.Payment.RequestedOn });
            }
        }

        return tasks
            .OrderBy(t => t.Urgency)
            .ThenBy(t => t.Kind)
            // The longest wait first; what falls due soonest first among what is coming up.
            .ThenByDescending(t => t.Urgency == TaskUrgency.Soon ? -(t.Days ?? 0) : t.Days ?? 0)
            .ThenBy(t => t.SiteName)
            .ToList();
    }
}
