using Canon.Projects.Domain.Common;
using Canon.Projects.Domain.Contractors;
using Canon.Projects.Domain.Engineers;

namespace Canon.Projects.Domain.Sites;

/// <summary>
/// A site a contractor works on. The contractor is paid the final invoice in four stages
/// (60%, 80%, 90%, 100%), one cheque each, in order: a stage's cheque is requested, then paid.
/// The 60% is paid before the final invoice exists, so it is worked out from the preliminary
/// estimate; the 80% then brings what was paid up to 80% of the final invoice.
/// Each stage falls due on its own condition: 60% once the executive drawing is done, the site received and the
/// contractor and the estimate recorded, before the site preparation (which does not wait for the cheque), 80% once the site is handed over, 90% two months after the hand-over, 100% once the contract dues are received.
/// The air conditioning supplier is paid its own invoice in two cheques: 90% once the units are
/// supplied and installed, the remaining 10% (the 100% stage) two months after the hand-over.
/// The work goes in order, each step waiting for the one before it: inspection, drawings and site
/// receipt, contractor and estimate, preparation, installation, hand-over.
/// </summary>
public class Site : BaseEntity
{
    /// <summary>Who does the work. A new site has none yet: one is named once the drawings are approved, for the 60% cheque.</summary>
    public Guid? ContractorId { get; set; }
    public Contractor? Contractor { get; set; }
    public Guid? EngineerId { get; set; }
    public Engineer? Engineer { get; set; }

    public string Name { get; set; } = "";
    public string ContractNumber { get; set; } = "";

    /// <summary>The device installed on the site, e.g. AQUILION PRIME, and its serial number.</summary>
    public string? DeviceModel { get; set; }
    public string? DeviceSerial { get; set; }

    /// <summary>The day the device was installed and put into operation.</summary>
    public DateOnly? InstalledOn { get; set; }
    public int? WarrantyMonths { get; set; }

    /// <summary>
    /// The day the warranty runs from: the hand-over. A site handed over before the app kept that day
    /// counts from its installation, as it used to.
    /// </summary>
    public DateOnly? WarrantyFrom => IsDelivered ? DeliveredOn ?? InstalledOn : null;

    /// <summary>The contractor's invoice for the final invoice amount. The amount always includes VAT.</summary>
    public string? InvoiceNumber { get; set; }

    /// <summary>What the requirements letter asks the hospital for. They depend on the distance, so each site has its own.</summary>
    public string? ElectricalCable { get; set; }
    public int? BreakerAmps { get; set; }

    /// <summary>
    /// The contractor's preliminary estimate (المقايسة الابتدائية): its total before tax. The 60% cheque is a share of it.
    /// </summary>
    public decimal? PreliminaryEstimate { get; set; }

    /// <summary>The estimate's number, and the day the contractor submitted it.</summary>
    public string? EstimateNumber { get; set; }
    public DateOnly? EstimateSubmittedOn { get; set; }

    /// <summary>
    /// The final invoice (المستخلص النهائي): its net, with 14% VAT added and the 1% commercial profits tax
    /// taken off. It is the total the contractor is paid across the four stages.
    /// </summary>
    public decimal? FinalInvoice { get; set; }

    /// <summary>What the lead glass costs. Kept for reference; it does not change what the contractor is paid.</summary>
    public decimal LeadGlass { get; set; }

    /// <summary>The air conditioning supplier's invoice: what its two cheques are worked out from.</summary>
    public decimal AcUnits { get; set; }
    public string? AcSupplier { get; set; }
    public string? AcInvoiceNumber { get; set; }

    /// <summary>The day the air conditioning was supplied and installed. Its 90% cheque falls due on it.</summary>
    public DateOnly? AcInstalledOn { get; set; }

    /// <summary>The day the site was inspected (المعاينة), and what was found there.</summary>
    public DateOnly? InspectedOn { get; set; }

    /// <summary>The power cable and the earthing cable. Either one not there: the hospital is sent the electricity and earthing letter.</summary>
    public FoundCheck PowerCable { get; set; }
    public FoundCheck EarthingCable { get; set; }

    /// <summary>The power cable and breaker found there.</summary>
    public string? CableNotes { get; set; }

    /// <summary>A place to store the device until it is installed (مكان التشوين), and the day it was stored there; none while it is not stored yet.</summary>
    public FoundCheck Storage { get; set; }
    public DateOnly? StorageOn { get; set; }

    public AcCheck AcCondition { get; set; }

    /// <summary>Whether the site needs structural changes (التعديلات الإنشائية).</summary>
    public FoundCheck StructuralChanges { get; set; }

    /// <summary>The inspection's notes; why the air conditioning is not acceptable, when it is not.</summary>
    public string? InspectionNotes { get; set; }

    /// <summary>
    /// Drawings and site receipt (الرسم الهندسي واستلام الموقع). The day of a drawing does not matter;
    /// the client's approval does. It comes from the radiology administration, the facility, or both: one is enough.
    /// </summary>
    public bool PreliminaryDrawing { get; set; }
    public DateOnly? RadiologyApprovedOn { get; set; }
    public DateOnly? HospitalApprovedOn { get; set; }
    public bool ExecutiveDrawing { get; set; }

    /// <summary>The day the site was received to work on. The last of this step: the 60% cheque and the preparation wait for it.</summary>
    public DateOnly? SiteReceivedOn { get; set; }

    /// <summary>Site preparation (تجهيز الموقع): the day each part was finished. The air conditioning's is <see cref="AcInstalledOn"/>, the keys' <see cref="KeysReceivedOn"/>.</summary>
    public DateOnly? WorksStartedOn { get; set; }
    public DateOnly? EpoxyDoneOn { get; set; }
    public DateOnly? LeadGlassDoneOn { get; set; }
    public DateOnly? DeskDoneOn { get; set; }
    public string? DeskNotes { get; set; }
    public DateOnly? ElectricityDoneOn { get; set; }

    /// <summary>The third-party items the site needs, and the day each was supplied: with the device's entry, once the site is finished.</summary>
    public bool NeedsEcg { get; set; }
    public DateOnly? EcgDoneOn { get; set; }
    public bool NeedsUps { get; set; }
    public DateOnly? UpsDoneOn { get; set; }
    public bool NeedsInjector { get; set; }
    public DateOnly? InjectorDoneOn { get; set; }
    public bool NeedsVitrea { get; set; }
    public DateOnly? VitreaDoneOn { get; set; }

    /// <summary>The day the device was brought into the site (دخول الجهاز).</summary>
    public DateOnly? DeviceEnteredOn { get; set; }

    /// <summary>The day the whole site was finished (الانتهاء من الموقع): recorded last, once every part is.</summary>
    public DateOnly? SiteFinishedOn { get; set; }

    /// <summary>
    /// The site was already past its preparation when the app began recording the steps before the
    /// installation, so none of them is asked of it.
    /// </summary>
    public bool PreparationWaived { get; set; }

    /// <summary>The day the site's keys were received.</summary>
    public DateOnly? KeysReceivedOn { get; set; }

    /// <summary>The day the earthing certificate (شهادة الأرضي) was received.</summary>
    public DateOnly? EarthingCertificateOn { get; set; }

    /// <summary>The day the radiation leakage measurement certificate (شهادة قياس التسريب) was received.</summary>
    public DateOnly? LeakageCertificateOn { get; set; }

    /// <summary>The day the training certificate (شهادة التدريب) was received. Optional.</summary>
    public DateOnly? TrainingCertificateOn { get; set; }

    /// <summary>The site was handed over to the client. The contractor's 80% and the air conditioning's last 10% fall due on it.</summary>
    public bool IsDelivered { get; set; }

    /// <summary>
    /// The day it was handed over: the day the device was installed and operating, asked for once. Sites from
    /// before that can hold a different <see cref="InstalledOn"/>. The contractor's 90% falls due two months
    /// after it. Unknown on sites handed over before the app asked for it.
    /// </summary>
    public DateOnly? DeliveredOn { get; set; }

    /// <summary>Why the site is not handed over yet, as last answered. Cleared once it is handed over.</summary>
    public string? HandoverHold { get; set; }

    /// <summary>
    /// The day the contract dues were received. They arrive once for the whole contract, so every site
    /// on the same contract number holds the same day. The 100% stage falls due on it.
    /// </summary>
    public DateOnly? FundsReceivedOn { get; set; }

    /// <summary>How long after the hand-over the contractor's 90% falls due.</summary>
    public const int HandoverWaitMonths = 2;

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

    /// <summary>
    /// The air conditioning is part of the preparation, unless the inspection accepted what the site
    /// already has and no supplier of ours is working on it.
    /// </summary>
    public bool NeedsAc => AcCondition != AcCheck.Accepted || AcUnits > 0 || !string.IsNullOrWhiteSpace(AcSupplier);

    /// <summary>The days of the work on the site, which starts once the drawings are approved.</summary>
    public IReadOnlyList<DateOnly?> PreparationDays =>
    [
        WorksStartedOn, LeadGlassDoneOn, DeskDoneOn, EpoxyDoneOn, ElectricityDoneOn, AcInstalledOn, KeysReceivedOn, SiteFinishedOn,
    ];

    /// <summary>The days of the entry of the device and the third-party items, which wait for the site to be finished.</summary>
    public IReadOnlyList<DateOnly?> EntryDays => [DeviceEnteredOn, EcgDoneOn, UpsDoneOn, InjectorDoneOn, VitreaDoneOn];

    public bool InspectionDone =>
        InspectedOn is not null && PowerCable != FoundCheck.NotChecked && EarthingCable != FoundCheck.NotChecked && Storage != FoundCheck.NotChecked
        && AcCondition != AcCheck.NotChecked && StructuralChanges != FoundCheck.NotChecked;

    public bool DrawingsDone => PreliminaryDrawing && (RadiologyApprovedOn ?? HospitalApprovedOn) is not null && ExecutiveDrawing && SiteReceivedOn is not null;

    /// <summary>The last day recorded of the approvals and the site receipt, once all of the step is done.</summary>
    public DateOnly? DrawingsDoneOn => DrawingsDone ? new[] { RadiologyApprovedOn, HospitalApprovedOn, SiteReceivedOn }.Max() : null;

    public bool HasContractor => ContractorId is not null || Contractor is not null;

    /// <summary>
    /// Contractor and estimate (المقاول والمقايسة): who does the work, and the estimate the 60% cheque is a
    /// share of. The numbers of the contract and the estimate are optional.
    /// </summary>
    public bool ContractDone => HasContractor && EstimateSubmittedOn is not null && PreliminaryEstimate is not null;

    /// <summary>
    /// Every part of the preparation is there but the last: the day the whole site was finished. The desk
    /// is optional, so it is not waited for.
    /// </summary>
    public bool PreparationPartsDone =>
        HasContractor && EstimateSubmittedOn is not null
        && WorksStartedOn is not null && LeadGlassDoneOn is not null && EpoxyDoneOn is not null && ElectricityDoneOn is not null
        && KeysReceivedOn is not null && (!NeedsAc || AcInstalledOn is not null) && EarthingCertificateOn is not null;

    public bool PreparationDone => PreparationPartsDone && SiteFinishedOn is not null;

    /// <summary>The day the preparation was finished, once all of it is.</summary>
    public DateOnly? PreparedOn => PreparationDone ? SiteFinishedOn : null;

    /// <summary>The preparation is behind the site: finished, or the site moved on before the app asked for it.</summary>
    public bool PreparationPassed => PreparationDone || PreparationWaived || InstalledOn is not null || IsDelivered;

    /// <summary>Entry of the device and the third-party items (دخول الجهاز و3rd party): the device, and each item the site needs.</summary>
    public bool EntryDone =>
        DeviceEnteredOn is not null
        && (!NeedsEcg || EcgDoneOn is not null) && (!NeedsUps || UpsDoneOn is not null)
        && (!NeedsInjector || InjectorDoneOn is not null) && (!NeedsVitrea || VitreaDoneOn is not null);

    public bool EntryPassed => (PreparationPassed && EntryDone) || PreparationWaived || InstalledOn is not null || IsDelivered;

    /// <summary>
    /// Installation (التركيب): the device's serial number and its warranty. The certificates are optional, and
    /// the day it was installed is the hand-over's.
    /// </summary>
    public bool InstallationDone => EntryPassed && !string.IsNullOrWhiteSpace(DeviceSerial) && WarrantyMonths is not null;

    public bool InstallationPassed => InstallationDone || InstalledOn is not null || IsDelivered;

    public bool ContractPassed => ContractDone || PreparationPassed;

    public bool DrawingsPassed => DrawingsDone || PreparationPassed;

    public bool InspectionPassed => InspectionDone || PreparationPassed;

    /// <summary>
    /// Refuse an edit that records a step while the one before it is not finished. Only what the edit
    /// records for the first time is checked, so a site already past a step can still be corrected.
    /// </summary>
    public void EnsureStepOrder(SiteSteps before)
    {
        var now = SiteSteps.Of(this);
        var moved = PreparationWaived || before.Installed || before.Delivered;

        static bool Added(IReadOnlyList<bool> now, IReadOnlyList<bool> before) => now.Zip(before, (n, b) => n && !b).Any(x => x);

        if (Added(now.Drawings, before.Drawings) && !moved && !InspectionDone)
            throw new DomainException("InspectionFirst", "أكمل المعاينة أولًا، ثم الرسم الهندسي واستلام الموقع.");
        if (Added(now.Preparation, before.Preparation) && !moved && !(InspectionDone && DrawingsDone))
            throw new DomainException("DrawingsFirst", "أكمل الرسم الهندسي واعتماد العميل واستلام الموقع أولًا، ثم تجهيز الموقع.");
        if (Added(now.Preparation, before.Preparation) && !moved && !ContractDone)
            throw new DomainException("ContractFirst", "سجّل المقاول والمقايسة أولًا، ثم تجهيز الموقع.");
        if (now.Finished && !before.Finished && !moved && !PreparationPartsDone)
            throw new DomainException("PartsFirst", "أكمل بنود تجهيز الموقع أولًا، ثم سجّل الانتهاء من الموقع.");
        if (Added(now.Entry, before.Entry) && !moved && !PreparationDone)
            throw new DomainException("PreparationFirst", "أكمل تجهيز الموقع أولًا، ثم سجّل دخول الجهاز والطرف الثالث.");
        if ((now.Installed && !before.Installed || now.Delivered && !before.Delivered) && !moved && !(PreparationDone && EntryDone))
            throw new DomainException("EntryFirst", "سجّل دخول الجهاز والطرف الثالث أولًا، ثم التركيب والتسليم.");
        if (now.Delivered && !before.Delivered && !before.Installed && !InstallationDone)
            throw new DomainException("InstallationFirst", "سجّل الرقم المسلسل ومدة الضمان أولًا، ثم التسليم النهائي.");
    }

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

    /// <summary>
    /// The first day the stage can fall due, where that is a date: the contractor's 90%, two months after
    /// the hand-over. On a site handed over before the app kept the day, it counts from its 80% cheque.
    /// </summary>
    public DateOnly? DueOn(Stage stage) => DueOn(PaymentTrack.Contractor, stage);

    public DateOnly? DueOn(PaymentTrack track, Stage stage) =>
        (track, stage) switch
        {
            (PaymentTrack.Contractor, Stage.S90) => (DeliveredOn ?? Payment80.PaidOn)?.AddMonths(HandoverWaitMonths),
            _ => null,
        };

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
            Stage.S60 when !DrawingsPassed => StageBlocker.NotDrawn,
            Stage.S60 when !ContractPassed => StageBlocker.NoEstimate,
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
            case StageBlocker.NotDrawn:
                throw new DomainException("NotDrawn", "تستحق دفعة 60% بعد الرسم التنفيذي واستلام الموقع. أكمل الخطوات السابقة أولًا.");
            case StageBlocker.NoEstimate:
                throw new DomainException("NoEstimate", "سجّل المقاول والمقايسة أولًا، ثم اطلب شيك دفعة 60%.");
            case StageBlocker.NotDelivered when track == PaymentTrack.AirConditioning:
                throw new DomainException("NotDelivered", "تُصرف الـ10% الباقية للتكييفات عند تسليم الموقع. حدّد أولًا أن الموقع سُلّم.");
            case StageBlocker.NotDelivered:
                throw new DomainException("NotDelivered", "تستحق دفعة 80% بعد تسليم الموقع. حدّد أولًا أن الموقع سُلّم.");
            case StageBlocker.NotInstalled:
                throw new DomainException("NotInstalled", "تستحق دفعة 90% للتكييفات بعد توريدها وتركيبها. سجّل تاريخ التركيب أولًا.");
            case StageBlocker.WaitingPeriod:
                throw new DomainException("WaitingPeriod",
                    $"تستحق دفعة {(int)stage}% في {DueOn(track, stage):yyyy/MM/dd}، بعد مرور مهلة الشهرين.");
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
