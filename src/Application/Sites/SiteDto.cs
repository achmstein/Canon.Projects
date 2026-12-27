using Canon.Projects.Domain.Sites;

namespace Canon.Projects.Application.Sites;

/// <summary>One stage's cheque, with its share and amount.</summary>
public sealed record StagePaymentDto(
    int Stage,
    decimal Share,
    decimal Amount,
    /// <summary>Whether what the amount is worked out from has been entered. The amount is 0 until then.</summary>
    bool AmountKnown,
    PaymentStatus Status,
    DateOnly? RequestedOn,
    DateOnly? PaidOn,
    string? ChequeNumber,
    int? DaysWaiting,
    /// <summary>Why the cheque cannot be requested today. None when it can, or once it is requested or paid.</summary>
    StageBlocker Blocker,
    /// <summary>The day a waiting stage falls due (contractor 90% and A/C 100%: two months after the hand-over).</summary>
    DateOnly? DueOn);

public sealed record SiteDto
{
    public required Guid Id { get; init; }
    /// <summary>None, with an empty name, until a contractor is named.</summary>
    public required Guid? ContractorId { get; init; }
    public required string ContractorName { get; init; } = "";
    public required Guid? EngineerId { get; init; }
    public required string? EngineerName { get; init; }
    public required string Name { get; init; } = "";
    public required string ContractNumber { get; init; } = "";
    public required string? DeviceModel { get; init; }
    public required string? DeviceSerial { get; init; }
    public required DateOnly? InstalledOn { get; init; }
    public required int? WarrantyMonths { get; init; }
    /// <summary>The day the warranty runs from: the hand-over, or the installation on a site handed over without a day.</summary>
    public required DateOnly? WarrantyFrom { get; init; }
    public required string? InvoiceNumber { get; init; }
    public required string? ElectricalCable { get; init; }
    public required int? BreakerAmps { get; init; }
    public required string? AcSupplier { get; init; }
    public required string? AcInvoiceNumber { get; init; }
    public required DateOnly? AcInstalledOn { get; init; }
    /// <summary>The air conditioning supplier's two cheques (90%, then 100%), worked out from <see cref="AcUnits"/>.</summary>
    public required IReadOnlyList<StagePaymentDto> AcPayments { get; init; } = [];
    /// <summary>The preliminary estimate's total before tax: what the 60% cheque is worked out from.</summary>
    public required decimal? PreliminaryEstimate { get; init; }
    /// <summary>The final invoice's net, after VAT and the commercial profits tax.</summary>
    public required decimal? FinalInvoice { get; init; }
    public required decimal LeadGlass { get; init; }
    public required decimal AcUnits { get; init; }
    public required DateOnly? InspectedOn { get; init; }
    public required FoundCheck PowerCable { get; init; }
    public required FoundCheck EarthingCable { get; init; }
    public required string? CableNotes { get; init; }
    public required FoundCheck Storage { get; init; }
    /// <summary>The day the device was stored there. None while it is not stored yet.</summary>
    public required DateOnly? StorageOn { get; init; }
    public required AcCheck AcCondition { get; init; }
    public required FoundCheck StructuralChanges { get; init; }
    public required string? InspectionNotes { get; init; }
    public required bool PreliminaryDrawing { get; init; }
    public required DateOnly? RadiologyApprovedOn { get; init; }
    public required DateOnly? HospitalApprovedOn { get; init; }
    public required bool ExecutiveDrawing { get; init; }
    public required DateOnly? SiteReceivedOn { get; init; }
    public required string? EstimateNumber { get; init; }
    public required DateOnly? EstimateSubmittedOn { get; init; }
    public required DateOnly? WorksStartedOn { get; init; }
    public required DateOnly? EpoxyDoneOn { get; init; }
    public required DateOnly? LeadGlassDoneOn { get; init; }
    public required DateOnly? DeskDoneOn { get; init; }
    public required string? DeskNotes { get; init; }
    public required DateOnly? ElectricityDoneOn { get; init; }
    public required bool NeedsEcg { get; init; }
    public required DateOnly? EcgDoneOn { get; init; }
    public required bool NeedsUps { get; init; }
    public required DateOnly? UpsDoneOn { get; init; }
    public required bool NeedsInjector { get; init; }
    public required DateOnly? InjectorDoneOn { get; init; }
    public required bool NeedsVitrea { get; init; }
    public required DateOnly? VitreaDoneOn { get; init; }
    public required DateOnly? DeviceEnteredOn { get; init; }
    public required DateOnly? KeysReceivedOn { get; init; }
    public required DateOnly? SiteFinishedOn { get; init; }
    /// <summary>The air conditioning is part of this site's preparation.</summary>
    public required bool NeedsAc { get; init; }
    public required bool InspectionDone { get; init; }
    public required bool DrawingsDone { get; init; }
    public required bool ContractDone { get; init; }
    public required bool PreparationDone { get; init; }
    public required bool EntryDone { get; init; }
    public required bool InstallationDone { get; init; }
    /// <summary>The day the whole site was finished, once every part of the preparation is.</summary>
    public required DateOnly? PreparedOn { get; init; }
    /// <summary>The step is behind the site: finished, or the site moved on before the app asked for it.</summary>
    public required bool InspectionPassed { get; init; }
    public required bool DrawingsPassed { get; init; }
    public required bool ContractPassed { get; init; }
    public required bool PreparationPassed { get; init; }
    public required bool EntryPassed { get; init; }
    public required bool InstallationPassed { get; init; }
    public required DateOnly? EarthingCertificateOn { get; init; }
    public required DateOnly? LeakageCertificateOn { get; init; }
    public required DateOnly? TrainingCertificateOn { get; init; }
    public required bool IsDelivered { get; init; }
    /// <summary>The day it was handed over. Unknown on sites handed over before the app asked for it.</summary>
    public required DateOnly? DeliveredOn { get; init; }
    /// <summary>Why the site is not handed over yet, when the user said.</summary>
    public required string? HandoverHold { get; init; }
    /// <summary>The day our money for this site arrived from Japan.</summary>
    public required DateOnly? FundsReceivedOn { get; init; }
    public required EpoxySupply EpoxySupply { get; init; }
    public required decimal? EpoxyQuantity { get; init; }
    public required string? Notes { get; init; }
    public required int Version { get; init; }

    /// <summary>What the contractor is paid in all: the final invoice, or the 60% of the estimate until it is in.</summary>
    public required decimal Total { get; init; }
    public required decimal Paid { get; init; }
    /// <summary>Cheques asked for and not issued yet.</summary>
    public required decimal Requested { get; init; }
    /// <summary>Stages whose cheque has not been asked for.</summary>
    public required decimal NotRequested { get; init; }
    public required decimal Remaining { get; init; }
    /// <summary>The highest stage paid, e.g. 80.</summary>
    public required int? PaidStage { get; init; }
    /// <summary>The first stage not paid yet: the one to act on.</summary>
    public required int? NextStage { get; init; }
    public required SitePhase Phase { get; init; }
    public required DateOnly? LastPaidOn { get; init; }
    public required int? DaysSinceLastPayment { get; init; }
    public required IReadOnlyList<SiteAlert> Alerts { get; init; } = [];
    public required IReadOnlyList<StagePaymentDto> Payments { get; init; } = [];

    public static SiteDto From(SiteView view)
    {
        var (s, m) = (view.Site, view.Metrics);
        return new SiteDto
        {
            Id = s.Id,
            ContractorId = s.ContractorId,
            ContractorName = s.Contractor?.Name ?? "",
            EngineerId = s.EngineerId,
            EngineerName = s.Engineer?.Name,
            Name = s.Name,
            ContractNumber = s.ContractNumber,
            DeviceModel = s.DeviceModel,
            DeviceSerial = s.DeviceSerial,
            InstalledOn = s.InstalledOn,
            WarrantyMonths = s.WarrantyMonths,
            WarrantyFrom = s.WarrantyFrom,
            InvoiceNumber = s.InvoiceNumber,
            ElectricalCable = s.ElectricalCable,
            BreakerAmps = s.BreakerAmps,
            AcSupplier = s.AcSupplier,
            AcInvoiceNumber = s.AcInvoiceNumber,
            AcInstalledOn = s.AcInstalledOn,
            AcPayments = m.AcTranches
                .Select(t => new StagePaymentDto((int)t.Stage, t.Share, t.Amount, t.AmountKnown, t.Status, t.RequestedOn, t.PaidOn, t.ChequeNumber, t.DaysWaiting, t.Blocker, t.DueOn))
                .ToList(),
            PreliminaryEstimate = s.PreliminaryEstimate,
            FinalInvoice = s.FinalInvoice,
            LeadGlass = s.LeadGlass,
            AcUnits = s.AcUnits,
            InspectedOn = s.InspectedOn,
            PowerCable = s.PowerCable,
            EarthingCable = s.EarthingCable,
            CableNotes = s.CableNotes,
            Storage = s.Storage,
            StorageOn = s.StorageOn,
            AcCondition = s.AcCondition,
            StructuralChanges = s.StructuralChanges,
            InspectionNotes = s.InspectionNotes,
            PreliminaryDrawing = s.PreliminaryDrawing,
            RadiologyApprovedOn = s.RadiologyApprovedOn,
            HospitalApprovedOn = s.HospitalApprovedOn,
            ExecutiveDrawing = s.ExecutiveDrawing,
            SiteReceivedOn = s.SiteReceivedOn,
            EstimateNumber = s.EstimateNumber,
            EstimateSubmittedOn = s.EstimateSubmittedOn,
            WorksStartedOn = s.WorksStartedOn,
            EpoxyDoneOn = s.EpoxyDoneOn,
            LeadGlassDoneOn = s.LeadGlassDoneOn,
            DeskDoneOn = s.DeskDoneOn,
            DeskNotes = s.DeskNotes,
            ElectricityDoneOn = s.ElectricityDoneOn,
            NeedsEcg = s.NeedsEcg,
            EcgDoneOn = s.EcgDoneOn,
            NeedsUps = s.NeedsUps,
            UpsDoneOn = s.UpsDoneOn,
            NeedsInjector = s.NeedsInjector,
            InjectorDoneOn = s.InjectorDoneOn,
            NeedsVitrea = s.NeedsVitrea,
            VitreaDoneOn = s.VitreaDoneOn,
            DeviceEnteredOn = s.DeviceEnteredOn,
            KeysReceivedOn = s.KeysReceivedOn,
            SiteFinishedOn = s.SiteFinishedOn,
            NeedsAc = s.NeedsAc,
            InspectionDone = s.InspectionDone,
            DrawingsDone = s.DrawingsDone,
            ContractDone = s.ContractDone,
            PreparationDone = s.PreparationDone,
            EntryDone = s.EntryDone,
            InstallationDone = s.InstallationDone,
            PreparedOn = s.PreparedOn,
            InspectionPassed = s.InspectionPassed,
            DrawingsPassed = s.DrawingsPassed,
            ContractPassed = s.ContractPassed,
            PreparationPassed = s.PreparationPassed,
            EntryPassed = s.EntryPassed,
            InstallationPassed = s.InstallationPassed,
            EarthingCertificateOn = s.EarthingCertificateOn,
            LeakageCertificateOn = s.LeakageCertificateOn,
            TrainingCertificateOn = s.TrainingCertificateOn,
            IsDelivered = s.IsDelivered,
            DeliveredOn = s.DeliveredOn,
            HandoverHold = s.HandoverHold,
            FundsReceivedOn = s.FundsReceivedOn,
            EpoxySupply = s.EpoxySupply,
            EpoxyQuantity = s.EpoxyQuantity,
            Notes = s.Notes,
            Version = s.Version,
            Total = m.Total,
            Paid = m.Paid,
            Requested = m.Requested,
            NotRequested = m.NotRequested,
            Remaining = m.Remaining,
            PaidStage = m.PaidStage is { } p ? (int)p : null,
            NextStage = m.NextStage is { } n ? (int)n : null,
            Phase = m.Phase,
            LastPaidOn = m.LastPaidOn,
            DaysSinceLastPayment = m.DaysSinceLastPayment,
            Alerts = m.Alerts,
            Payments = m.Tranches
                .Select(t => new StagePaymentDto((int)t.Stage, t.Share, t.Amount, t.AmountKnown, t.Status, t.RequestedOn, t.PaidOn, t.ChequeNumber, t.DaysWaiting, t.Blocker, t.DueOn))
                .ToList(),
        };
    }
}
