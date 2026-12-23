using Canon.Projects.Application.Common;
using Canon.Projects.Application.Common.Interfaces;
using Canon.Projects.Application.Common.Security;
using Canon.Projects.Domain.Epoxy;
using Canon.Projects.Domain.Settings;
using Canon.Projects.Application.Sites.Commands;
using Canon.Projects.Domain.Common;
using Canon.Projects.Domain.Sites;

namespace Canon.Projects.Application.Epoxy;

public enum EpoxyState
{
    Available,
    Low,
    Empty,
    Shortage,
}

public sealed record EpoxySummary(string ItemName, string Unit, decimal Received, decimal Used, decimal Balance, decimal Minimum, EpoxyState State)
{
    public static EpoxySummary From(SystemSettings settings, decimal received, decimal used)
    {
        var balance = received - used;
        var state = balance < 0 ? EpoxyState.Shortage
            : balance == 0 ? EpoxyState.Empty
            : balance <= settings.EpoxyMinimum ? EpoxyState.Low
            : EpoxyState.Available;
        return new EpoxySummary(settings.EpoxyItemName, settings.EpoxyUnit, received, used, balance, settings.EpoxyMinimum, state);
    }
}

public sealed record EpoxyReceiptDto(
    Guid Id,
    DateOnly Date,
    decimal Quantity,
    string? Note,
    string? CreatedBy,
    string? Supplier,
    string? InvoiceNumber,
    decimal? Amount,
    PaymentStatus PaymentStatus,
    DateOnly? RequestedOn,
    DateOnly? PaidOn,
    string? ChequeNumber)
{
    public static EpoxyReceiptDto From(EpoxyReceipt r) =>
        new(r.Id, r.Date, r.Quantity, r.Note, r.CreatedBy, r.Supplier, r.InvoiceNumber, r.Amount,
            r.Payment.Status, r.Payment.RequestedOn, r.Payment.PaidOn, r.Payment.ChequeNumber);
}

public sealed record EpoxyUsage(string Name, int Sites, decimal Quantity);

public sealed record EpoxySiteDto(Guid Id, string Name, string ContractorName, string? EngineerName, decimal? Quantity);

public sealed record EpoxyDto(
    EpoxySummary Summary,
    IReadOnlyList<EpoxyReceiptDto> Receipts,
    IReadOnlyList<EpoxyUsage> ByContractor,
    IReadOnlyList<EpoxyUsage> ByEngineer,
    IReadOnlyList<EpoxySiteDto> Sites);

[Authorize(AllSites = true)]
public record GetEpoxyQuery : IRequest<EpoxyDto>;

public class GetEpoxyQueryHandler(IApplicationDbContext db) : IRequestHandler<GetEpoxyQuery, EpoxyDto>
{
    public async Task<EpoxyDto> Handle(GetEpoxyQuery request, CancellationToken cancellationToken)
    {
        var settings = await db.Settings.AsNoTracking().SingleAsync(cancellationToken);
        var sites = await db.Sites.AsNoTracking()
            .Include(s => s.Contractor).Include(s => s.Engineer)
            .Where(s => s.EpoxySupply == EpoxySupply.OnUs)
            .ToListAsync(cancellationToken);
        var receipts = await db.EpoxyReceipts.AsNoTracking().ToListAsync(cancellationToken);

        var summary = EpoxySummary.From(settings, receipts.Sum(r => r.Quantity), sites.Sum(s => s.EpoxyQuantity ?? 0));

        return new EpoxyDto(
            summary,
            receipts.OrderByDescending(r => r.Date).ThenByDescending(r => r.Created)
                .Select(EpoxyReceiptDto.From).ToList(),
            Usage(sites, s => s.Contractor?.Name ?? "—"),
            Usage(sites, s => s.Engineer?.Name ?? "—"),
            sites.OrderBy(s => s.Contractor?.Name).ThenBy(s => s.Name)
                .Select(s => new EpoxySiteDto(s.Id, s.Name, s.Contractor?.Name ?? "", s.Engineer?.Name, s.EpoxyQuantity)).ToList());
    }

    private static List<EpoxyUsage> Usage(List<Site> sites, Func<Site, string> key) =>
        sites.GroupBy(key)
            .Select(g => new EpoxyUsage(g.Key, g.Count(), g.Sum(s => s.EpoxyQuantity ?? 0)))
            .OrderByDescending(u => u.Quantity)
            .ToList();
}

[Authorize(AllSites = true)]
public record GetEpoxyReceiptQuery(Guid Id) : IRequest<EpoxyReceiptDto>;

public class GetEpoxyReceiptQueryHandler(IApplicationDbContext db) : IRequestHandler<GetEpoxyReceiptQuery, EpoxyReceiptDto>
{
    public async Task<EpoxyReceiptDto> Handle(GetEpoxyReceiptQuery request, CancellationToken cancellationToken) =>
        EpoxyReceiptDto.From(await db.EpoxyReceipts.AsNoTracking().SingleOrDefaultAsync(r => r.Id == request.Id, cancellationToken)
                             ?? throw new NotFoundException(nameof(EpoxyReceipt), request.Id));
}

[Authorize(Roles = Roles.Editors, AllSites = true)]
public record AddEpoxyReceiptCommand(DateOnly Date, decimal Quantity, string? Note, string? Supplier = null, string? InvoiceNumber = null, decimal? Amount = null)
    : IRequest<Guid>;

public class AddEpoxyReceiptCommandValidator : AbstractValidator<AddEpoxyReceiptCommand>
{
    public AddEpoxyReceiptCommandValidator()
    {
        RuleFor(x => x.Quantity).NotEqual(0).WithMessage("اكتب الكمية");
        RuleFor(x => x.Note).MaximumLength(500);
        RuleFor(x => x.Supplier).MaximumLength(200);
        RuleFor(x => x.Supplier).Empty().When(x => x.Quantity < 0).WithMessage("التصحيح بالسالب لا يكون له مورد");
        RuleFor(x => x.InvoiceNumber).MaximumLength(100);
        RuleFor(x => x.Amount).GreaterThanOrEqualTo(0).When(x => x.Amount is not null);
    }
}

public class AddEpoxyReceiptCommandHandler(IApplicationDbContext db, IUser user, TimeProvider clock)
    : IRequestHandler<AddEpoxyReceiptCommand, Guid>
{
    public async Task<Guid> Handle(AddEpoxyReceiptCommand request, CancellationToken cancellationToken)
    {
        var entity = new EpoxyReceipt
        {
            Date = request.Date,
            Quantity = request.Quantity,
            Note = Text.Clean(request.Note),
            Supplier = Text.Clean(request.Supplier),
            InvoiceNumber = Text.Clean(request.InvoiceNumber),
            Amount = request.Amount,
            CreatedBy = user.UserName,
            Created = clock.GetUtcNow(),
        };
        db.EpoxyReceipts.Add(entity);
        await db.SaveChangesAsync(cancellationToken);
        return entity.Id;
    }
}

[Authorize(Roles = Roles.Admin)]
public record DeleteEpoxyReceiptCommand(Guid Id) : IRequest;

public class DeleteEpoxyReceiptCommandHandler(IApplicationDbContext db) : IRequestHandler<DeleteEpoxyReceiptCommand>
{
    public async Task Handle(DeleteEpoxyReceiptCommand request, CancellationToken cancellationToken)
    {
        var entity = await db.EpoxyReceipts.FindAsync([request.Id], cancellationToken)
                     ?? throw new NotFoundException(nameof(EpoxyReceipt), request.Id);
        db.EpoxyReceipts.Remove(entity);
        await db.SaveChangesAsync(cancellationToken);
    }
}

/// <summary>The supplier and its invoice, usually entered once the invoice arrives after the epoxy.</summary>
[Authorize(Roles = Roles.Editors, AllSites = true)]
public record UpdateEpoxyInvoiceCommand(Guid Id, string? Supplier, string? InvoiceNumber, decimal? Amount) : IRequest;

public class UpdateEpoxyInvoiceCommandValidator : AbstractValidator<UpdateEpoxyInvoiceCommand>
{
    public UpdateEpoxyInvoiceCommandValidator()
    {
        RuleFor(x => x.Supplier).MaximumLength(200);
        RuleFor(x => x.InvoiceNumber).MaximumLength(100);
        RuleFor(x => x.Amount).GreaterThanOrEqualTo(0).When(x => x.Amount is not null);
    }
}

public class UpdateEpoxyInvoiceCommandHandler(IApplicationDbContext db) : IRequestHandler<UpdateEpoxyInvoiceCommand>
{
    public async Task Handle(UpdateEpoxyInvoiceCommand request, CancellationToken cancellationToken)
    {
        var entity = await db.EpoxyReceipts.FindAsync([request.Id], cancellationToken)
                     ?? throw new NotFoundException(nameof(EpoxyReceipt), request.Id);
        if (entity.Quantity < 0 && !string.IsNullOrWhiteSpace(request.Supplier))
            throw new DomainException("CorrectionHasNoSupplier", "التصحيح بالسالب لا يكون له مورد.");
        if (entity.Payment.Status != PaymentStatus.NotRequested && string.IsNullOrWhiteSpace(request.Supplier))
            throw new DomainException("ChequeStarted", "طُلب شيك لهذا التوريد، فلا يمكن حذف المورد. تراجع عن الشيك أولًا.");
        entity.Supplier = Text.Clean(request.Supplier);
        entity.InvoiceNumber = Text.Clean(request.InvoiceNumber);
        entity.Amount = request.Amount;
        await db.SaveChangesAsync(cancellationToken);
    }
}

/// <summary>Request, pay or undo the supplier's cheque for a delivery. <c>On</c> defaults to today.</summary>
[Authorize(Roles = Roles.Editors, AllSites = true)]
public record UpdateEpoxyPaymentCommand(Guid Id, PaymentAction Action, DateOnly? On, string? ChequeNumber) : IRequest;

public class UpdateEpoxyPaymentCommandValidator : AbstractValidator<UpdateEpoxyPaymentCommand>
{
    public UpdateEpoxyPaymentCommandValidator(TimeProvider clock)
    {
        RuleFor(x => x.Action).IsInEnum();
        RuleFor(x => x.On)
            .Must(d => d <= DateOnly.FromDateTime(clock.GetLocalNow().DateTime)).When(x => x.On is not null)
            .WithMessage("التاريخ لا يمكن أن يكون في المستقبل");
        RuleFor(x => x.ChequeNumber).MaximumLength(100);
    }
}

public class UpdateEpoxyPaymentCommandHandler(IApplicationDbContext db, TimeProvider clock) : IRequestHandler<UpdateEpoxyPaymentCommand>
{
    public async Task Handle(UpdateEpoxyPaymentCommand request, CancellationToken cancellationToken)
    {
        var entity = await db.EpoxyReceipts.FindAsync([request.Id], cancellationToken)
                     ?? throw new NotFoundException(nameof(EpoxyReceipt), request.Id);
        var on = request.On ?? DateOnly.FromDateTime(clock.GetLocalNow().DateTime);
        switch (request.Action)
        {
            case PaymentAction.Request: entity.RequestCheque(on); break;
            case PaymentAction.Pay: entity.RecordPayment(on, Text.Clean(request.ChequeNumber)); break;
            case PaymentAction.Undo: entity.Undo(); break;
        }
        await db.SaveChangesAsync(cancellationToken);
    }
}
