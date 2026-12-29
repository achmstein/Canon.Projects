using Canon.Projects.Domain.Common;
using Canon.Projects.Domain.Sites;

namespace Canon.Projects.Domain.UnitTests;

/// <summary>
/// The work goes in order: inspection, drawings, contractor and estimate, preparation, entry of the device, installation, hand-over. A step cannot
/// be recorded until the one before it is finished; sites already past a step are left alone.
/// </summary>
public class StepOrderTests
{
    private static readonly DateOnly Day = new(2026, 3, 10);

    /// <summary>The code of the refusal an edit meets, or null when it is allowed.</summary>
    private static string? Edit(Site site, Action<Site> edit)
    {
        var before = SiteSteps.Of(site);
        edit(site);
        try
        {
            site.EnsureStepOrder(before);
            return null;
        }
        catch (DomainException e)
        {
            return e.Code;
        }
    }

    private static Site NewSite() => new() { Name = "Site" };

    private static void Inspect(Site s)
    {
        s.InspectedOn = Day;
        s.PowerCable = s.EarthingCable = s.StructuralChanges = FoundCheck.NotFound;
        s.Storage = FoundCheck.Found;
        s.AcCondition = AcCheck.Rejected;
    }

    private static void Draw(Site s)
    {
        s.PreliminaryDrawing = s.ExecutiveDrawing = true;
        s.RadiologyApprovedOn = s.HospitalApprovedOn = s.SiteReceivedOn = Day;
    }

    private static void Contract(Site s)
    {
        s.ContractorId = Guid.NewGuid();
        s.EstimateSubmittedOn = Day;
        s.PreliminaryEstimate = 100_000m;
    }

    /// <summary>The contractor, and every part of the preparation but the last: the site finished.</summary>
    private static void Work(Site s)
    {
        Contract(s);
        s.WorksStartedOn = s.LeadGlassDoneOn = s.EpoxyDoneOn = s.ElectricityDoneOn
            = s.KeysReceivedOn = s.AcInstalledOn = s.EarthingCertificateOn = Day;
    }

    private static void Prepare(Site s)
    {
        Work(s);
        s.SiteFinishedOn = Day;
    }

    private static void Enter(Site s) => s.DeviceEnteredOn = Day;

    private static void Install(Site s) => (s.DeviceSerial, s.WarrantyMonths) = ("A1", 24);

    /// <summary>The hand-over and the installation are one day.</summary>
    private static void Deliver(Site s) => (s.IsDelivered, s.DeliveredOn, s.InstalledOn) = (true, Day, s.InstalledOn ?? Day);

    [Test]
    public void EachStep_WaitsForTheOneBeforeIt()
    {
        Edit(NewSite(), s => s.PreliminaryDrawing = true).ShouldBe("InspectionFirst");
        Edit(NewSite(), s => { Inspect(s); s.StructuralChanges = FoundCheck.NotChecked; Draw(s); }).ShouldBe("InspectionFirst");
        Edit(NewSite(), s => { Inspect(s); s.WorksStartedOn = Day; }).ShouldBe("DrawingsFirst");
        // One side of the client, at least, approves the drawings.
        Edit(NewSite(), s => { Inspect(s); Draw(s); s.RadiologyApprovedOn = s.HospitalApprovedOn = null; s.WorksStartedOn = Day; }).ShouldBe("DrawingsFirst");
        Edit(NewSite(), s => { Inspect(s); Draw(s); s.SiteReceivedOn = null; s.WorksStartedOn = Day; }).ShouldBe("DrawingsFirst");
        Edit(NewSite(), s => { Inspect(s); Draw(s); s.WorksStartedOn = Day; }).ShouldBe("ContractFirst");
        Edit(NewSite(), s => { Inspect(s); Draw(s); Contract(s); s.PreliminaryEstimate = null; s.WorksStartedOn = Day; }).ShouldBe("ContractFirst");
        Edit(NewSite(), s => { Inspect(s); Draw(s); Contract(s); s.SiteFinishedOn = Day; }).ShouldBe("PartsFirst");
        Edit(NewSite(), s => { Inspect(s); Draw(s); Work(s); Enter(s); }).ShouldBe("PreparationFirst");
        Edit(NewSite(), s => { Inspect(s); Draw(s); Work(s); s.ThirdParty = ["UPS"]; }).ShouldBe("PreparationFirst");
        Edit(NewSite(), s => { Inspect(s); Draw(s); Prepare(s); Install(s); Deliver(s); }).ShouldBe("EntryFirst");
        Edit(NewSite(), s => { Inspect(s); Draw(s); Prepare(s); s.InstalledOn = Day; }).ShouldBe("EntryFirst");
        Edit(NewSite(), s => { Inspect(s); Draw(s); Prepare(s); Enter(s); Deliver(s); }).ShouldBe("InstallationFirst");
        Edit(new Site { Name = "Old", PreparationWaived = true }, Deliver).ShouldBe("InstallationFirst");
    }

    [Test]
    public void Inspection_ChecksEachCableOnItsOwn_AndTakesAStoragePlaceWithNoDay()
    {
        var site = NewSite();
        Inspect(site);
        site.StorageOn.ShouldBeNull();
        site.InspectionDone.ShouldBeTrue();

        site.EarthingCable = FoundCheck.NotChecked;
        site.InspectionDone.ShouldBeFalse();
    }

    [Test]
    public void StepsInOrder_AreAllowed_OneByOneOrTogether()
    {
        var site = NewSite();
        Edit(site, Inspect).ShouldBeNull();
        Edit(site, Draw).ShouldBeNull();
        Edit(site, Contract).ShouldBeNull();
        Edit(site, s => s.EpoxyDoneOn = Day).ShouldBeNull();
        Edit(site, Work).ShouldBeNull();
        Edit(site, s => s.SiteFinishedOn = Day).ShouldBeNull();
        Edit(site, Enter).ShouldBeNull();
        Edit(site, Install).ShouldBeNull();
        Edit(site, Deliver).ShouldBeNull();

        Edit(NewSite(), s => { Inspect(s); Draw(s); Prepare(s); Enter(s); Install(s); Deliver(s); }).ShouldBeNull();
    }

    [Test]
    public void SitesAlreadyPastAStep_AreNotBlocked()
    {
        Edit(new Site { Name = "Old", PreparationWaived = true }, s => s.InstalledOn = Day).ShouldBeNull();
        Edit(new Site { Name = "Installed", InstalledOn = Day }, s => s.KeysReceivedOn = Day).ShouldBeNull();
        Edit(new Site { Name = "Installed", InstalledOn = Day }, Deliver).ShouldBeNull();
        Edit(new Site { Name = "Delivered", IsDelivered = true }, s => s.InstalledOn = Day).ShouldBeNull();
        // Correcting what is already recorded is always allowed.
        Edit(new Site { Name = "Keys", KeysReceivedOn = Day }, s => s.KeysReceivedOn = Day.AddDays(1)).ShouldBeNull();
    }

    [Test]
    public void AcceptedAirConditioning_IsNotAskedForAgain_UnlessASupplierWorksOnIt()
    {
        var site = NewSite();
        Inspect(site);
        Prepare(site);
        site.AcInstalledOn = null;
        site.PreparationDone.ShouldBeFalse();

        site.AcCondition = AcCheck.Accepted;
        site.PreparationDone.ShouldBeTrue();

        site.AcSupplier = "مورد";
        site.PreparationDone.ShouldBeFalse();
    }

    [Test]
    public void Entry_WaitsForTheDevice_AndNotForTheThirdPartyItems()
    {
        var site = NewSite();
        Prepare(site);
        site.EntryPassed.ShouldBeFalse();
        // An item is chosen, by any name, without a day; it does not stand for the device.
        Edit(site, s => s.ThirdParty = ["UPS", "طابعة أفلام"]).ShouldBeNull();
        site.EntryPassed.ShouldBeFalse();
        Enter(site);
        site.EntryPassed.ShouldBeTrue();
    }

    [Test]
    public void Installation_NeedsTheSerialAndTheWarranty_ButNoCertificate()
    {
        var site = NewSite();
        Prepare(site);
        Enter(site);
        site.DeviceSerial = "A1";
        site.InstallationPassed.ShouldBeFalse();
        site.WarrantyMonths = 24;
        site.InstallationPassed.ShouldBeTrue();
        (site.TrainingCertificateOn, site.LeakageCertificateOn).ShouldBe((null, null));

        // A site installed before these were asked for is not taken back to them.
        new Site { Name = "Installed", InstalledOn = Day }.InstallationPassed.ShouldBeTrue();
    }

    [Test]
    public void Preparation_NeedsAContractor_AndElectricity_ButNotTheDeskOrTheEstimateNumber()
    {
        var site = NewSite();
        Prepare(site);
        site.EstimateNumber.ShouldBeNull();
        site.DeskDoneOn.ShouldBeNull();
        site.PreparationDone.ShouldBeTrue();

        site.ElectricityDoneOn = null;
        site.PreparationDone.ShouldBeFalse();
        site.ElectricityDoneOn = Day;

        site.ContractorId = null;
        site.PreparationDone.ShouldBeFalse();
    }

    [Test]
    public void Warranty_RunsFromTheHandOver_OrTheInstallationWhenItsDayIsUnknown()
    {
        var site = new Site { Name = "Site", InstalledOn = Day };
        site.WarrantyFrom.ShouldBeNull();

        site.IsDelivered = true;
        site.WarrantyFrom.ShouldBe(Day);

        site.DeliveredOn = Day.AddDays(20);
        site.WarrantyFrom.ShouldBe(Day.AddDays(20));
    }
}
