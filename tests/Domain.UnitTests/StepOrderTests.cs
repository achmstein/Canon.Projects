using Canon.Projects.Domain.Common;
using Canon.Projects.Domain.Sites;

namespace Canon.Projects.Domain.UnitTests;

/// <summary>
/// The work goes in order: contract, inspection, preparation, installation, hand-over. A step cannot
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

    private static Site WithContract() => new() { Name = "Site", ContractNumber = "53" };

    private static void Inspect(Site s)
    {
        s.InspectedOn = Day;
        s.PowerCable = CableCheck.Accepted;
        s.EarthCable = CableCheck.Missing;
        s.AcCondition = AcCheck.Rejected;
    }

    private static void Prepare(Site s) =>
        s.EpoxyDoneOn = s.LeadGlassDoneOn = s.AcInstalledOn = s.DeviceEnteredOn = s.KeysReceivedOn = Day;

    private static void Deliver(Site s) => (s.IsDelivered, s.DeliveredOn) = (true, Day);

    [Test]
    public void EachStep_WaitsForTheOneBeforeIt()
    {
        Edit(new Site { Name = "Site" }, Inspect).ShouldBe("ContractFirst");
        Edit(WithContract(), s => s.EpoxyDoneOn = Day).ShouldBe("InspectionFirst");
        Edit(WithContract(), s => { s.InspectedOn = Day; s.KeysReceivedOn = Day; }).ShouldBe("InspectionFirst");
        Edit(WithContract(), s => { Inspect(s); s.InstalledOn = Day; }).ShouldBe("PreparationFirst");
        Edit(WithContract(), s => { Inspect(s); Prepare(s); Deliver(s); }).ShouldBe("InstallationFirst");
    }

    [Test]
    public void StepsInOrder_AreAllowed_OneByOneOrTogether()
    {
        var site = WithContract();
        Edit(site, Inspect).ShouldBeNull();
        Edit(site, s => s.EpoxyDoneOn = Day).ShouldBeNull();
        Edit(site, Prepare).ShouldBeNull();
        Edit(site, s => s.InstalledOn = Day).ShouldBeNull();
        Edit(site, Deliver).ShouldBeNull();

        Edit(WithContract(), s => { Inspect(s); Prepare(s); s.InstalledOn = Day; Deliver(s); }).ShouldBeNull();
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
        var site = WithContract();
        Inspect(site);
        Prepare(site);
        site.AcInstalledOn = null;
        site.PreparationDone.ShouldBeFalse();

        site.AcCondition = AcCheck.Accepted;
        site.PreparationDone.ShouldBeTrue();

        site.AcSupplier = "مورد";
        site.PreparationDone.ShouldBeFalse();
    }
}
