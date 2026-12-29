using Canon.Projects.Application.Common.AuditLog;
using Canon.Projects.Domain.Contractors;
using Canon.Projects.Domain.Engineers;
using Canon.Projects.Domain.Epoxy;
using Canon.Projects.Domain.Settings;
using Canon.Projects.Domain.Sites;
using Canon.Projects.Infrastructure.Identity;
using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Canon.Projects.Infrastructure.Data.Configurations;

public class ContractorConfiguration : IEntityTypeConfiguration<Contractor>
{
    public void Configure(EntityTypeBuilder<Contractor> b)
    {
        b.Property(x => x.Id).ValueGeneratedNever();
        b.Property(x => x.Name).HasMaxLength(200).IsRequired();
        b.HasIndex(x => x.Name).IsUnique();
        b.Property(x => x.Alias).HasMaxLength(100);
        b.Property(x => x.Phone).HasMaxLength(50);
    }
}

public class EngineerConfiguration : IEntityTypeConfiguration<Engineer>
{
    public void Configure(EntityTypeBuilder<Engineer> b)
    {
        b.Property(x => x.Id).ValueGeneratedNever();
        b.Property(x => x.Name).HasMaxLength(100).IsRequired();
        b.HasIndex(x => x.Name).IsUnique();
    }
}

public class SiteConfiguration : IEntityTypeConfiguration<Site>
{
    public void Configure(EntityTypeBuilder<Site> b)
    {
        b.Property(x => x.Id).ValueGeneratedNever();
        b.Property(x => x.Name).HasMaxLength(300).IsRequired();
        b.Property(x => x.ContractNumber).HasMaxLength(100);
        b.Property(x => x.DeviceModel).HasMaxLength(100);
        b.Property(x => x.DeviceSerial).HasMaxLength(100);
        b.Property(x => x.InvoiceNumber).HasMaxLength(100);
        b.Property(x => x.ElectricalCable).HasMaxLength(50);
        b.Property(x => x.AcSupplier).HasMaxLength(200);
        b.Property(x => x.AcInvoiceNumber).HasMaxLength(100);
        b.Property(x => x.Notes).HasMaxLength(2000);
        b.Property(x => x.PowerCable).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.EarthingCable).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.CableNotes).HasMaxLength(300);
        b.Property(x => x.DeskNotes).HasMaxLength(300);
        // The names, in the site's own row as a JSON list.
        b.PrimitiveCollection(x => x.ThirdParty);
        b.Property(x => x.Storage).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.StructuralChanges).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.EstimateNumber).HasMaxLength(100);
        b.Property(x => x.AcCondition).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.InspectionNotes).HasMaxLength(1000);
        // Each stage's cheque lives in the site's own row: Payment60_Status, Payment60_PaidOn, …
        foreach (var payment in new Expression<Func<Site, StagePayment?>>[] { x => x.Payment60, x => x.Payment80, x => x.Payment90, x => x.Payment100, x => x.AcPayment90, x => x.AcPayment100 })
            b.ComplexProperty(payment, p =>
            {
                p.Property(x => x.Status).HasConversion<string>().HasMaxLength(20);
                p.Property(x => x.ChequeNumber).HasMaxLength(100);
            });
        b.Property(x => x.EpoxySupply).HasConversion<string>().HasMaxLength(30);
        b.Property(x => x.Version).IsConcurrencyToken();
        b.HasOne(x => x.Contractor).WithMany(x => x.Sites).HasForeignKey(x => x.ContractorId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Engineer).WithMany(x => x.Sites).HasForeignKey(x => x.EngineerId).OnDelete(DeleteBehavior.SetNull);
        b.HasIndex(x => new { x.ContractorId, x.SortOrder });
    }
}

public class SystemSettingsConfiguration : IEntityTypeConfiguration<SystemSettings>
{
    public void Configure(EntityTypeBuilder<SystemSettings> b)
    {
        b.ToTable("Settings");
        b.Property(x => x.Id).ValueGeneratedNever();
        b.Property(x => x.EpoxyItemName).HasMaxLength(100);
        b.Property(x => x.EpoxyUnit).HasMaxLength(20);
        b.Property(x => x.EpoxyPartNumber).HasMaxLength(50);
        b.HasData(new SystemSettings());
    }
}

public class EpoxyReceiptConfiguration : IEntityTypeConfiguration<EpoxyReceipt>
{
    public void Configure(EntityTypeBuilder<EpoxyReceipt> b)
    {
        b.Property(x => x.Id).ValueGeneratedNever();
        b.Property(x => x.Note).HasMaxLength(500);
        b.Property(x => x.Supplier).HasMaxLength(200);
        b.Property(x => x.InvoiceNumber).HasMaxLength(100);
        b.Property(x => x.CreatedBy).HasMaxLength(256);
        b.ComplexProperty(x => x.Payment, p =>
        {
            p.Property(x => x.Status).HasConversion<string>().HasMaxLength(20);
            p.Property(x => x.ChequeNumber).HasMaxLength(100);
        });
    }
}

public class AuditLogEntryConfiguration : IEntityTypeConfiguration<AuditLogEntry>
{
    public void Configure(EntityTypeBuilder<AuditLogEntry> b)
    {
        b.Property(x => x.Id).ValueGeneratedNever();
        b.Property(x => x.EntityType).HasMaxLength(50);
        b.Property(x => x.Action).HasMaxLength(20);
        b.Property(x => x.UserName).HasMaxLength(256);
        b.Property(x => x.Label).HasMaxLength(300);
        b.HasIndex(x => new { x.EntityType, x.EntityId });
    }
}

public class ApplicationUserConfiguration : IEntityTypeConfiguration<ApplicationUser>
{
    public void Configure(EntityTypeBuilder<ApplicationUser> b)
    {
        b.Property(x => x.DisplayName).HasMaxLength(100);
    }
}
