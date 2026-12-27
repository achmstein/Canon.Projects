using System.Linq.Expressions;
using Canon.Projects.Application.Common;
using Canon.Projects.Application.Common.Exceptions;
using Canon.Projects.Application.Common.Interfaces;
using Canon.Projects.Application.Common.Security;
using Canon.Projects.Domain.Sites;

namespace Canon.Projects.Application.Sites.Commands;

public abstract record SiteFields
{
    /// <summary>None on a new site: one is named for the 60% cheque. Once named it can be changed, not taken off.</summary>
    public Guid? ContractorId { get; init; }
    public Guid? EngineerId { get; init; }
    public string Name { get; init; } = "";
    public string? ContractNumber { get; init; }
    public string? DeviceModel { get; init; }
    public string? DeviceSerial { get; init; }
    public DateOnly? InstalledOn { get; init; }
    public int? WarrantyMonths { get; init; }
    public string? InvoiceNumber { get; init; }
    public string? ElectricalCable { get; init; }
    public int? BreakerAmps { get; init; }
    public string? AcSupplier { get; init; }
    public string? AcInvoiceNumber { get; init; }
    public DateOnly? AcInstalledOn { get; init; }
    public decimal LeadGlass { get; init; }
    public decimal AcUnits { get; init; }
    public decimal? PreliminaryEstimate { get; init; }
    public decimal? FinalInvoice { get; init; }
    public DateOnly? InspectedOn { get; init; }
    public FoundCheck PowerCable { get; init; }
    public FoundCheck EarthingCable { get; init; }
    public string? CableNotes { get; init; }
    public FoundCheck Storage { get; init; }
    public DateOnly? StorageOn { get; init; }
    public AcCheck AcCondition { get; init; }
    public FoundCheck StructuralChanges { get; init; }
    public string? InspectionNotes { get; init; }
    public bool PreliminaryDrawing { get; init; }
    public DateOnly? RadiologyApprovedOn { get; init; }
    public DateOnly? HospitalApprovedOn { get; init; }
    public bool ExecutiveDrawing { get; init; }
    public DateOnly? SiteReceivedOn { get; init; }
    public string? EstimateNumber { get; init; }
    public DateOnly? EstimateSubmittedOn { get; init; }
    public DateOnly? WorksStartedOn { get; init; }
    public DateOnly? EpoxyDoneOn { get; init; }
    public DateOnly? LeadGlassDoneOn { get; init; }
    public DateOnly? DeskDoneOn { get; init; }
    public string? DeskNotes { get; init; }
    public DateOnly? ElectricityDoneOn { get; init; }
    public bool NeedsEcg { get; init; }
    public DateOnly? EcgDoneOn { get; init; }
    public bool NeedsUps { get; init; }
    public DateOnly? UpsDoneOn { get; init; }
    public bool NeedsInjector { get; init; }
    public DateOnly? InjectorDoneOn { get; init; }
    public bool NeedsVitrea { get; init; }
    public DateOnly? VitreaDoneOn { get; init; }
    public DateOnly? DeviceEnteredOn { get; init; }
    public DateOnly? KeysReceivedOn { get; init; }
    public DateOnly? SiteFinishedOn { get; init; }
    public DateOnly? EarthingCertificateOn { get; init; }
    public DateOnly? LeakageCertificateOn { get; init; }
    public DateOnly? TrainingCertificateOn { get; init; }
    public bool IsDelivered { get; init; }
    /// <summary>The day of the hand-over; today when a hand-over is recorded without one.</summary>
    public DateOnly? DeliveredOn { get; init; }
    public string? HandoverHold { get; init; }
    public DateOnly? FundsReceivedOn { get; init; }
    public EpoxySupply EpoxySupply { get; init; }
    public decimal? EpoxyQuantity { get; init; }
    public string? Notes { get; init; }

    internal void ApplyTo(Site site, SiteSteps before, DateOnly today)
    {
        site.ContractorId = ContractorId;
        site.EngineerId = EngineerId;
        site.Name = Text.Clean(Name)!;
        site.ContractNumber = Text.Clean(ContractNumber) ?? "";
        site.DeviceModel = Text.Clean(DeviceModel);
        site.DeviceSerial = Text.Clean(DeviceSerial);
        site.InstalledOn = InstalledOn;
        site.WarrantyMonths = WarrantyMonths;
        site.InvoiceNumber = Text.Clean(InvoiceNumber);
        site.ElectricalCable = Text.Clean(ElectricalCable);
        site.BreakerAmps = BreakerAmps;
        site.AcSupplier = Text.Clean(AcSupplier);
        site.AcInvoiceNumber = Text.Clean(AcInvoiceNumber);
        site.AcInstalledOn = AcInstalledOn;
        site.LeadGlass = LeadGlass;
        site.AcUnits = AcUnits;
        site.PreliminaryEstimate = PreliminaryEstimate;
        site.FinalInvoice = FinalInvoice;
        site.InspectedOn = InspectedOn;
        site.PowerCable = PowerCable;
        site.EarthingCable = EarthingCable;
        site.CableNotes = PowerCable == FoundCheck.Found ? Text.Clean(CableNotes) : null;
        site.Storage = Storage;
        site.StorageOn = Storage == FoundCheck.Found ? StorageOn : null;
        site.AcCondition = AcCondition;
        site.StructuralChanges = StructuralChanges;
        site.InspectionNotes = string.IsNullOrWhiteSpace(InspectionNotes) ? null : InspectionNotes.Trim();
        site.PreliminaryDrawing = PreliminaryDrawing;
        site.RadiologyApprovedOn = RadiologyApprovedOn;
        site.HospitalApprovedOn = HospitalApprovedOn;
        site.ExecutiveDrawing = ExecutiveDrawing;
        site.SiteReceivedOn = SiteReceivedOn;
        site.EstimateNumber = Text.Clean(EstimateNumber);
        site.EstimateSubmittedOn = EstimateSubmittedOn;
        site.WorksStartedOn = WorksStartedOn;
        site.EpoxyDoneOn = EpoxyDoneOn;
        site.LeadGlassDoneOn = LeadGlassDoneOn;
        site.DeskDoneOn = DeskDoneOn;
        site.DeskNotes = Text.Clean(DeskNotes);
        site.ElectricityDoneOn = ElectricityDoneOn;
        site.NeedsEcg = NeedsEcg;
        site.EcgDoneOn = NeedsEcg ? EcgDoneOn : null;
        site.NeedsUps = NeedsUps;
        site.UpsDoneOn = NeedsUps ? UpsDoneOn : null;
        site.NeedsInjector = NeedsInjector;
        site.InjectorDoneOn = NeedsInjector ? InjectorDoneOn : null;
        site.NeedsVitrea = NeedsVitrea;
        site.VitreaDoneOn = NeedsVitrea ? VitreaDoneOn : null;
        site.DeviceEnteredOn = DeviceEnteredOn;
        site.KeysReceivedOn = KeysReceivedOn;
        site.SiteFinishedOn = SiteFinishedOn;
        site.EarthingCertificateOn = EarthingCertificateOn;
        site.LeakageCertificateOn = LeakageCertificateOn;
        site.TrainingCertificateOn = TrainingCertificateOn;
        site.IsDelivered = IsDelivered;
        // A site handed over before the app kept the day stays without one until someone enters it.
        site.DeliveredOn = !IsDelivered ? null : DeliveredOn ?? (before.Delivered ? null : today);
        // The final hand-over is the day the device was installed and operating: one day, given once.
        if (IsDelivered && !before.Delivered) site.InstalledOn ??= site.DeliveredOn;
        site.HandoverHold = IsDelivered ? null : Text.Clean(HandoverHold);
        site.FundsReceivedOn = FundsReceivedOn;
        site.SetEpoxy(EpoxySupply, EpoxyQuantity);
        site.Notes = string.IsNullOrWhiteSpace(Notes) ? null : Notes.Trim();
        site.EnsureStepOrder(before);
    }
}

public class SiteFieldsValidator<T> : AbstractValidator<T> where T : SiteFields
{
    public SiteFieldsValidator(IApplicationDbContext db, TimeProvider clock)
    {
        RuleFor(x => x.FundsReceivedOn)
            .Must(d => d <= DateOnly.FromDateTime(clock.GetLocalNow().DateTime))
            .When(x => x.FundsReceivedOn is not null)
            .WithMessage("التاريخ في المستقبل");
        RuleFor(x => x.Name).NotEmpty().WithMessage("اكتب اسم الموقع").MaximumLength(300);
        RuleFor(x => x.ContractNumber).MaximumLength(100);
        RuleFor(x => x.DeviceModel).MaximumLength(100);
        RuleFor(x => x.DeviceSerial).MaximumLength(100);
        RuleFor(x => x.InvoiceNumber).MaximumLength(100);
        RuleFor(x => x.ElectricalCable).MaximumLength(50);
        RuleFor(x => x.BreakerAmps).InclusiveBetween(1, 5000).When(x => x.BreakerAmps is not null)
            .WithMessage("قدرة القاطع بالأمبير، من 1 إلى 5000");
        RuleFor(x => x.AcSupplier).MaximumLength(200);
        RuleFor(x => x.AcInvoiceNumber).MaximumLength(100);
        RuleFor(x => x.AcInstalledOn)
            .Must(d => d <= DateOnly.FromDateTime(clock.GetLocalNow().DateTime)).When(x => x.AcInstalledOn is not null)
            .WithMessage("تاريخ تركيب التكييفات لا يمكن أن يكون في المستقبل");
        RuleFor(x => x.WarrantyMonths).InclusiveBetween(1, 240).When(x => x.WarrantyMonths is not null)
            .WithMessage("مدة الضمان بالشهور، من 1 إلى 240");
        RuleFor(x => x.InstalledOn)
            .Must(d => d <= DateOnly.FromDateTime(clock.GetLocalNow().DateTime)).When(x => x.InstalledOn is not null)
            .WithMessage("تاريخ التركيب لا يمكن أن يكون في المستقبل");
        RuleFor(x => x.ContractorId)
            .MustAsync((id, ct) => db.Contractors.AnyAsync(c => c.Id == id, ct))
            .When(x => x.ContractorId is not null)
            .WithMessage("اختر المقاول");
        RuleFor(x => x.HandoverHold).MaximumLength(300);
        RuleFor(x => x.PowerCable).IsInEnum();
        RuleFor(x => x.EarthingCable).IsInEnum();
        RuleFor(x => x.CableNotes).MaximumLength(300);
        RuleFor(x => x.DeskNotes).MaximumLength(300);
        RuleFor(x => x.Storage).IsInEnum();
        RuleFor(x => x.StructuralChanges).IsInEnum();
        RuleFor(x => x.EstimateNumber).MaximumLength(100);
        RuleFor(x => x.SiteFinishedOn).GreaterThanOrEqualTo(x => x.WorksStartedOn)
            .When(x => x.SiteFinishedOn is not null && x.WorksStartedOn is not null)
            .WithMessage("تاريخ الانتهاء من الموقع قبل تاريخ بدء الأعمال");
        RuleFor(x => x.AcCondition).IsInEnum();
        RuleFor(x => x.InspectionNotes).MaximumLength(1000);
        RuleFor(x => x.InspectionNotes).NotEmpty().When(x => x.AcCondition == AcCheck.Rejected)
            .WithMessage("اكتب سبب عدم قبول التكييفات في الملاحظات");
        foreach (var day in new Expression<Func<T, DateOnly?>>[]
                 {
                     x => x.InspectedOn, x => x.RadiologyApprovedOn, x => x.HospitalApprovedOn, x => x.SiteReceivedOn,
                     x => x.EstimateSubmittedOn, x => x.WorksStartedOn, x => x.EpoxyDoneOn, x => x.LeadGlassDoneOn, x => x.DeskDoneOn,
                     x => x.ElectricityDoneOn, x => x.TrainingCertificateOn,
                     x => x.EcgDoneOn, x => x.UpsDoneOn, x => x.InjectorDoneOn, x => x.VitreaDoneOn,
                     x => x.DeviceEnteredOn, x => x.KeysReceivedOn, x => x.SiteFinishedOn, x => x.DeliveredOn,
                 })
            RuleFor(day)
                .Must(d => d is null || d <= DateOnly.FromDateTime(clock.GetLocalNow().DateTime))
                .WithMessage("التاريخ في المستقبل");
        RuleFor(x => x.EngineerId)
            .MustAsync((id, ct) => db.Engineers.AnyAsync(e => e.Id == id, ct))
            .When(x => x.EngineerId is not null)
            .WithMessage("المهندس غير موجود");
        RuleFor(x => x.PreliminaryEstimate).GreaterThanOrEqualTo(0).When(x => x.PreliminaryEstimate is not null);
        RuleFor(x => x.FinalInvoice).GreaterThanOrEqualTo(0).When(x => x.FinalInvoice is not null);
        RuleFor(x => x.LeadGlass).GreaterThanOrEqualTo(0);
        RuleFor(x => x.AcUnits).GreaterThanOrEqualTo(0);
        RuleFor(x => x.EpoxyQuantity).GreaterThanOrEqualTo(0).When(x => x.EpoxyQuantity is not null);
        RuleFor(x => x.Notes).MaximumLength(2000);
    }
}

[Authorize(Roles = Roles.Editors)]
public record CreateSiteCommand : SiteFields, IRequest<Guid>;

public class CreateSiteCommandValidator(IApplicationDbContext db, TimeProvider clock) : SiteFieldsValidator<CreateSiteCommand>(db, clock);

public class CreateSiteCommandHandler(IApplicationDbContext db, SiteViews views, SiteScope scope) : IRequestHandler<CreateSiteCommand, Guid>
{
    public async Task<Guid> Handle(CreateSiteCommand request, CancellationToken cancellationToken)
    {
        var site = new Site { SortOrder = await SiteLoader.NextOrder(db, request.ContractorId, cancellationToken) };
        request.ApplyTo(site, SiteSteps.None, views.Today);
        // An engineer's account adds sites to that engineer.
        if (await scope.EngineerAsync() is { } own) site.EngineerId = own;
        // Our money arrives once for the whole contract: a new site on it takes the day already recorded.
        if (site.FundsReceivedOn is null && !string.IsNullOrEmpty(site.ContractNumber))
            site.FundsReceivedOn = await db.Sites
                .Where(s => s.ContractNumber == site.ContractNumber && s.FundsReceivedOn != null)
                .Select(s => s.FundsReceivedOn)
                .FirstOrDefaultAsync(cancellationToken);
        db.Sites.Add(site);
        await db.SaveChangesAsync(cancellationToken);
        return site.Id;
    }
}

[Authorize(Roles = Roles.Editors)]
public record UpdateSiteCommand : SiteFields, IRequest
{
    public Guid Id { get; init; }
    public int Version { get; init; }
}

public class UpdateSiteCommandValidator(IApplicationDbContext db, TimeProvider clock) : SiteFieldsValidator<UpdateSiteCommand>(db, clock);

public class UpdateSiteCommandHandler(IApplicationDbContext db, SiteViews views, SiteScope scope) : IRequestHandler<UpdateSiteCommand>
{
    public async Task Handle(UpdateSiteCommand request, CancellationToken cancellationToken)
    {
        var site = await SiteLoader.ForUpdate(db, scope, request.Id, request.Version, cancellationToken);
        var fundsBefore = site.FundsReceivedOn;
        if (request.ContractorId is null && site.ContractorId is not null)
            throw new Common.Exceptions.ValidationException("contractorId", "اختر المقاول");
        // A site joins its new contractor's list at the end.
        if (request.ContractorId != site.ContractorId)
            site.SortOrder = await SiteLoader.NextOrder(db, request.ContractorId, cancellationToken);
        request.ApplyTo(site, SiteSteps.Of(site), views.Today);
        if (await scope.EngineerAsync() is { } own) site.EngineerId = own;
        // Our money arrives once for the whole contract: the day is the same on every site of it.
        if (site.FundsReceivedOn != fundsBefore && !string.IsNullOrEmpty(site.ContractNumber))
        {
            var others = await db.Sites
                .Where(s => s.ContractNumber == site.ContractNumber && s.Id != site.Id)
                .ToListAsync(cancellationToken);
            foreach (var other in others) other.FundsReceivedOn = site.FundsReceivedOn;
        }
        await db.SaveChangesAsync(cancellationToken);
    }
}

public enum PaymentAction
{
    /// <summary>Ask for the stage's cheque.</summary>
    Request,
    /// <summary>The stage's cheque was issued: the stage is paid.</summary>
    Pay,
    /// <summary>Take back the stage's last step, to fix a mistake.</summary>
    Undo,
}

/// <summary>Move one stage's cheque forward (request, pay) or one step back (undo).</summary>
[Authorize(Roles = Roles.Editors)]
public record UpdatePaymentCommand(Guid Id, int Stage, PaymentAction Action, DateOnly? On, string? ChequeNumber, int Version,
    PaymentTrack Track = PaymentTrack.Contractor) : IRequest;

public class UpdatePaymentCommandValidator : AbstractValidator<UpdatePaymentCommand>
{
    public UpdatePaymentCommandValidator(TimeProvider clock)
    {
        RuleFor(x => x.Track).IsInEnum();
        RuleFor(x => x).Must(x => Site.StagesOf(x.Track).Contains((Stage)x.Stage)).OverridePropertyName("stage")
            .WithMessage("مرحلة غير معروفة");
        RuleFor(x => x.Action).IsInEnum();
        RuleFor(x => x.On)
            .Must(d => d <= DateOnly.FromDateTime(clock.GetLocalNow().DateTime))
            .When(x => x.On is not null)
            .WithMessage("التاريخ في المستقبل");
        RuleFor(x => x.ChequeNumber).MaximumLength(100);
    }
}

public class UpdatePaymentCommandHandler(IApplicationDbContext db, SiteViews views, SiteScope scope) : IRequestHandler<UpdatePaymentCommand>
{
    public async Task Handle(UpdatePaymentCommand request, CancellationToken cancellationToken)
    {
        var site = await SiteLoader.ForUpdate(db, scope, request.Id, request.Version, cancellationToken);
        var stage = (Stage)request.Stage;
        var on = request.On ?? views.Today;
        switch (request.Action)
        {
            case PaymentAction.Request: site.RequestCheque(request.Track, stage, on); break;
            case PaymentAction.Pay: site.RecordPayment(request.Track, stage, on, Text.Clean(request.ChequeNumber)); break;
            case PaymentAction.Undo: site.Undo(request.Track, stage); break;
        }
        await db.SaveChangesAsync(cancellationToken);
    }
}

[Authorize(Roles = Roles.Admin)]
public record DeleteSiteCommand(Guid Id) : IRequest;

public class DeleteSiteCommandHandler(IApplicationDbContext db) : IRequestHandler<DeleteSiteCommand>
{
    public async Task Handle(DeleteSiteCommand request, CancellationToken cancellationToken)
    {
        var site = await db.Sites.FindAsync([request.Id], cancellationToken)
                   ?? throw new NotFoundException(nameof(Site), request.Id);
        db.Sites.Remove(site);
        await db.SaveChangesAsync(cancellationToken);
    }
}

internal static class SiteLoader
{
    public static async Task<int> NextOrder(IApplicationDbContext db, Guid? contractorId, CancellationToken ct) =>
        (await db.Sites.Where(s => s.ContractorId == contractorId).MaxAsync(s => (int?)s.SortOrder, ct) ?? 0) + 1;

    public static async Task<Site> ForUpdate(IApplicationDbContext db, SiteScope scope, Guid id, int version, CancellationToken ct)
    {
        var site = await db.Sites.FindAsync([id], ct) ?? throw new NotFoundException(nameof(Site), id);
        await scope.CheckAsync(site);
        if (site.Version != version)
            throw new ConflictException("Stale", "عدّل مستخدم آخر هذا الموقع. حدّث الصفحة وحاول مرة أخرى.");
        return site;
    }
}
