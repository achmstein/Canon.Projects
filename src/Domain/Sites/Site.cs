using Canon.Projects.Domain.Common;
using Canon.Projects.Domain.Contractors;
using Canon.Projects.Domain.Engineers;

namespace Canon.Projects.Domain.Sites;

/// <summary>
/// A site a contractor works on. The contractor is paid the final invoice in four stages
/// (60%, 80%, 90%, 100%), one cheque each, in order: a stage's cheque is requested, then paid.
/// The 60% is paid before the final invoice exists, so it is worked out from the preliminary
/// estimate; the 80% then brings what was paid up to 80% of the final invoice.
/// Each stage falls due on its own condition: 60% once the site is entered, 80% once the site is
/// handed over, 90% two months after the 80% cheque is paid, 100% once the contract dues are received.
/// The air conditioning supplier is paid its own invoice in two cheques: 90% once the units are
/// supplied and installed, the remaining 10% (the 100% stage) once the site is handed over.
/// </summary>
public class Site : BaseEntity
{
    public Guid ContractorId { get; set; }
    public Contractor Contractor { get; set; } = null!;
    public Guid? EngineerId { get; set; }
    public Engineer? Engineer { get; set; }

    public string Name { get; set; } = "";
    public string ContractNumber { get; set; } = "";

    /// <summary>The device installed on the site, e.g. AQUILION PRIME, and its serial number.</summary>
    public string? DeviceModel { get; set; }
    public string? DeviceSerial { get; set; }

    /// <summary>The day the device was installed and put into operation. The warranty runs from it.</summary>
    public DateOnly? InstalledOn { get; set; }
    public int? WarrantyMonths { get; set; }

    /// <summary>The contractor's invoice for the final invoice amount. The amount always includes VAT.</summary>
    public string? InvoiceNumber { get; set; }

    /// <summary>What the requirements letter asks the hospital for. They depend on the distance, so each site has its own.</summary>
    public string? ElectricalCable { get; set; }
    public int? BreakerAmps { get; set; }

    /// <summary>
    /// The contractor's preliminary estimate (المقايسة الابتدائية): its total before tax. The 60% cheque is a share of it.
    /// </summary>
    public decimal? PreliminaryEstimate { get; set; }

    /// <summary>
    /// The final invoice (المستخلص النهائي): its net, with 14% VAT added and the 1% commercial profits tax
    /// taken off. It is the total the contractor is paid across the four stages.
    /// </summary>
    public decimal? FinalInvoice { get; set; }

    /// <summary>Kept for reference; it does not change what the contractor is paid.</summary>
    public decimal LeadGlass { get; set; }

    /// <summary>The air conditioning supplier's invoice: what its two cheques are worked out from.</summary>
    public decimal AcUnits { get; set; }
    public string? AcSupplier { get; set; }
    public string? AcInvoiceNumber { get; set; }

    /// <summary>The day the air conditioning was supplied and installed. Its 90% cheque falls due on it.</summary>
    public DateOnly? AcInstalledOn { get; set; }

    /// <summary>The day the site's keys were received.</summary>
    public DateOnly? KeysReceivedOn { get; set; }

    /// <summary>The day the earthing certificate (شهادة الأرضي) was received.</summary>
    public DateOnly? EarthingCertificateOn { get; set; }

    /// <summary>The day the radiation leakage measurement certificate (شهادة قياس التسريب) was received.</summary>
    public DateOnly? LeakageCertificateOn { get; set; }

    /// <summary>The site was handed over to the client. The 80% stage falls due on it.</summary>
    public bool IsDelivered { get; set; }

    /// <summary>Why the site is not handed over yet, as last answered. Cleared once it is handed over.</summary>
    public string? HandoverHold { get; set; }

    /// <summary>
    /// The day the contract dues were received. They arrive once for the whole contract, so every site
    /// on the same contract number holds the same day. The 100% stage falls due on it.
    /// </summary>
    public DateOnly? FundsReceivedOn { get; set; }

    /// <summary>How long after the 80% cheque is paid the 90% stage falls due.</summary>
    public const int Stage90WaitMonths = 2;

    public StagePayment Payment60 { get; private set; } = new();
    public StagePayment Payment80 { get; private set; } = new();
    public StagePayment Payment90 { get; private set; } = new();
    public StagePayment Payment100 { get; private set; } = new();

    public StagePayment AcPayment90 { get; private set; } = new();
    public StagePayment AcPayment100 { get; private set; } = new();

    public EpoxySupply EpoxySupply { get; private set; }
    public decimal? EpoxyQuantity { get; private set; }

    public string? Notes { get; set; }

    public int SortOrder { get; set; }
    public DateTimeOffset Created { get; set; }
    public DateTimeOffset LastModified { get; set; }
    public int Version { get; set; }

    public static readonly Stage[] Stages = [Stage.S60, Stage.S80, Stage.S90, Stage.S100];
    public static readonly Stage[] AcStages = [Stage.S90, Stage.S100];

    public static Stage[] StagesOf(PaymentTrack track) => track == PaymentTrack.AirConditioning ? AcStages : Stages;

    /// <summary>The air conditioning cheques' shares of its invoice: 90%, then the remaining 10%.</summary>
    public static decimal AcShare(Stage stage) => stage == Stage.S90 ? 0.9m : 0.1m;

    public StagePayment Payment(Stage stage) => Payment(PaymentTrack.Contractor, stage);

    public StagePayment Payment(PaymentTrack track, Stage stage) => (track, stage) switch
    {
        (PaymentTrack.Contractor, Stage.S60) => Payment60,
        (PaymentTrack.Contractor, Stage.S80) => Payment80,
        (PaymentTrack.Contractor, Stage.S90) => Payment90,
        (PaymentTrack.Contractor, Stage.S100) => Payment100,
        (PaymentTrack.AirConditioning, Stage.S90) => AcPayment90,
        (PaymentTrack.AirConditioning, Stage.S100) => AcPayment100,
        _ => throw new DomainException("UnknownStage", "مرحلة غير معروفة."),
    };

    /// <summary>The first day the stage can fall due, where that is a date: only the contractor's 90%, once 80% is paid.</summary>
    public DateOnly? DueOn(Stage stage) => DueOn(PaymentTrack.Contractor, stage);

    public DateOnly? DueOn(PaymentTrack track, Stage stage) =>
        track == PaymentTrack.Contractor && stage == Stage.S90 ? Payment80.PaidOn?.AddMonths(Stage90WaitMonths) : null;

    /// <summary>What stops this stage's cheque from being requested on a given day, if anything.</summary>
    public StageBlocker BlockerFor(Stage stage, DateOnly on) => BlockerFor(PaymentTrack.Contractor, stage, on);

    public StageBlocker BlockerFor(PaymentTrack track, Stage stage, DateOnly on)
    {
        if (StagesOf(track).Any(s => s < stage && Payment(track, s).Status != PaymentStatus.Paid)) return StageBlocker.EarlierStageUnpaid;
        if (track == PaymentTrack.AirConditioning)
            return stage switch
            {
                Stage.S90 when AcInstalledOn is null => StageBlocker.NotInstalled,
                Stage.S100 when !IsDelivered => StageBlocker.NotDelivered,
                _ => StageBlocker.None,
            };
        return stage switch
        {
            Stage.S80 when !IsDelivered => StageBlocker.NotDelivered,
            Stage.S90 when DueOn(track, stage) is { } due && on < due => StageBlocker.WaitingPeriod,
            Stage.S100 when FundsReceivedOn is null => StageBlocker.FundsNotReceived,
            _ => StageBlocker.None,
        };
    }

    /// <summary>Ask for this stage's cheque. The stages before it must be paid, and its own condition met.</summary>
    public void RequestCheque(Stage stage, DateOnly on) => RequestCheque(PaymentTrack.Contractor, stage, on);

    public void RequestCheque(PaymentTrack track, Stage stage, DateOnly on)
    {
        var payment = Payment(track, stage);
        if (payment.Status != PaymentStatus.NotRequested)
            throw new DomainException("AlreadyRequested", $"سبق طلب شيك {(int)stage}%.");
        EnsureEarlierStagesPaid(track, stage);
        EnsureDue(track, stage, on);
        payment.Request(on);
    }

    /// <summary>Record that this stage's cheque was issued. Asking for it first is optional.</summary>
    public void RecordPayment(Stage stage, DateOnly on, string? chequeNumber) => RecordPayment(PaymentTrack.Contractor, stage, on, chequeNumber);

    public void RecordPayment(PaymentTrack track, Stage stage, DateOnly on, string? chequeNumber)
    {
        var payment = Payment(track, stage);
        if (payment.Status == PaymentStatus.Paid)
            throw new DomainException("AlreadyPaid", $"سبق صرف دفعة {(int)stage}%.");
        EnsureEarlierStagesPaid(track, stage);
        // A cheque already requested passed its condition then.
        if (payment.Status == PaymentStatus.NotRequested) EnsureDue(track, stage, on);
        if (payment.RequestedOn is { } requested && on < requested)
            throw new DomainException("PaidBeforeRequested", "تاريخ الصرف قبل تاريخ طلب الشيك.");
        payment.Pay(on, chequeNumber);
    }

    /// <summary>Take back the last step on a stage, to fix a mistake. Later stages must not have started.</summary>
    public void Undo(Stage stage) => Undo(PaymentTrack.Contractor, stage);

    public void Undo(PaymentTrack track, Stage stage)
    {
        var payment = Payment(track, stage);
        if (payment.Status == PaymentStatus.NotRequested)
            throw new DomainException("NothingToUndo", $"لا يوجد ما يُتراجع عنه في دفعة {(int)stage}%.");
        var later = StagesOf(track).Where(s => s > stage).FirstOrDefault(s => Payment(track, s).Status != PaymentStatus.NotRequested);
        if (later != default)
            throw new DomainException("LaterStageStarted", $"تراجع عن دفعة {(int)later}% أولًا.");
        payment.StepBack();
    }

    /// <summary>Load a stage as it was recorded elsewhere (the original sheet). No order checks.</summary>
    public void RestorePayment(Stage stage, PaymentStatus status, DateOnly? requestedOn, DateOnly? paidOn, string? chequeNumber = null) =>
        Payment(stage).Restore(status, requestedOn, paidOn, chequeNumber);

    public void SetEpoxy(EpoxySupply supply, decimal? quantity)
    {
        EpoxySupply = supply;
        EpoxyQuantity = supply == EpoxySupply.None ? null : quantity;
    }

    private void EnsureDue(PaymentTrack track, Stage stage, DateOnly on)
    {
        switch (BlockerFor(track, stage, on))
        {
            case StageBlocker.NotDelivered when track == PaymentTrack.AirConditioning:
                throw new DomainException("NotDelivered", "تُصرف الـ10% الباقية للتكييفات بعد تسليم الموقع. حدّد أولًا أن الموقع سُلّم.");
            case StageBlocker.NotDelivered:
                throw new DomainException("NotDelivered", "تستحق دفعة 80% بعد تسليم الموقع. حدّد أولًا أن الموقع سُلّم.");
            case StageBlocker.NotInstalled:
                throw new DomainException("NotInstalled", "تستحق دفعة 90% للتكييفات بعد توريدها وتركيبها. سجّل تاريخ التركيب أولًا.");
            case StageBlocker.WaitingPeriod:
                throw new DomainException("WaitingPeriod",
                    $"تستحق دفعة 90% في {DueOn(track, stage):yyyy/MM/dd}، بعد مرور شهرين على صرف 80%.");
            case StageBlocker.FundsNotReceived:
                throw new DomainException("FundsNotReceived", "تستحق دفعة 100% عند استلام مستحقات العقد. سجّل تاريخ الاستلام أولًا.");
        }
    }

    private void EnsureEarlierStagesPaid(PaymentTrack track, Stage stage)
    {
        if (track == PaymentTrack.AirConditioning && string.IsNullOrWhiteSpace(AcSupplier))
            throw new DomainException("NoSupplier", "اكتب اسم مورد التكييفات أولًا.");
        var unpaid = StagesOf(track).Where(s => s < stage).FirstOrDefault(s => Payment(track, s).Status != PaymentStatus.Paid);
        if (unpaid != default)
            throw new DomainException("EarlierStageUnpaid", $"دفعة {(int)unpaid}% لم تُصرف بعد. تُصرف الدفعات بالترتيب.");
    }
}
