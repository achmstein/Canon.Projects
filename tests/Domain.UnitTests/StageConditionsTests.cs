using Canon.Projects.Domain.Common;
using Canon.Projects.Domain.Settings;
using Canon.Projects.Domain.Sites;

namespace Canon.Projects.Domain.UnitTests;

/// <summary>
/// Each stage falls due on its own condition: 60% once the site is received, 80% on hand-over,
/// 90% two months after the hand-over, 100% once our money arrives from Japan.
/// </summary>
public class StageConditionsTests
{
    private static readonly DateOnly Day = new(2026, 3, 10);
    private static readonly SystemSettings Settings = new();

    private static Site NewSite() => new() { Name = "Site", FinalInvoice = 100_000m, ContractorId = Guid.NewGuid(), PreparationWaived = true };

    private static Site PaidUpTo(Stage last, DateOnly on)
    {
        var site = NewSite();
        site.IsDelivered = true;
        foreach (var stage in Site.Stages.Where(s => s <= last))
            site.RestorePayment(stage, PaymentStatus.Paid, null, on);
        return site;
    }

    private static SiteMetrics Metrics(Site site, DateOnly today) => SiteCalculator.Calculate(site, Settings, today);

    /// <summary>The figures of a real site's papers: both cheques were issued for exactly these amounts.</summary>
    [Test]
    public void Amounts_Take60FromTheEstimate_ThenSettleAgainstTheFinalInvoice()
    {
        var site = new Site { Name = "Site", PreliminaryEstimate = 289_270m };

        var before = Metrics(site, Day);
        before.Tranches.Select(t => t.AmountKnown).ShouldBe([true, false, false, false]);
        before.Tranches[0].Amount.ShouldBe(173_562m);
        before.Total.ShouldBe(173_562m);

        site.FinalInvoice = 340_096m;

        var after = Metrics(site, Day);
        after.Tranches[0].Amount.ShouldBe(173_562m);
        after.Tranches[1].Amount.ShouldBe(98_514m);
        after.Tranches.Sum(t => t.Amount).ShouldBe(340_096m);
        after.Tranches.ShouldAllBe(t => t.AmountKnown);
    }

    [Test]
    public void Amounts_WithNoEstimate_AreSharesOfTheFinalInvoice() =>
        Metrics(NewSite(), Day).Tranches.Select(t => t.Amount).ShouldBe([60_000m, 20_000m, 10_000m, 10_000m]);

    [Test]
    public void Amounts_WhenTheEstimateWasFarTooHigh_AreNeverNegative()
    {
        var site = new Site { Name = "Site", PreliminaryEstimate = 150_000m, FinalInvoice = 100_000m };

        Metrics(site, Day).Tranches.Select(t => t.Amount).ShouldBe([90_000m, 0m, 0m, 10_000m]);
    }

    [TestCase(true, false, true)]
    [TestCase(false, true, true)]
    [TestCase(true, true, true)]
    [TestCase(false, false, false)]
    public void Drawings_NeedOneOfTheTwoApprovals(bool radiology, bool facility, bool done)
    {
        var site = new Site
        {
            Name = "Site", PreliminaryDrawing = true, ExecutiveDrawing = true, SiteReceivedOn = Day,
            RadiologyApprovedOn = radiology ? Day : null, HospitalApprovedOn = facility ? Day : null,
        };

        site.DrawingsDone.ShouldBe(done);
        site.DrawingsDoneOn.ShouldBe(done ? Day : null);
    }

    [Test]
    public void Stage60_WaitsForTheDrawingsAndTheContract_ButNotForThePreparation()
    {
        var site = new Site
        {
            Name = "Site", PreliminaryEstimate = 100_000m,
            PreliminaryDrawing = true, RadiologyApprovedOn = Day.AddDays(3), HospitalApprovedOn = Day, ExecutiveDrawing = true,
        };

        site.BlockerFor(Stage.S60, Day).ShouldBe(StageBlocker.NotDrawn);
        site.DrawingsDoneOn.ShouldBeNull();
        Metrics(site, Day).Alerts.ShouldNotContain(SiteAlert.ChequeDue);
        Should.Throw<DomainException>(() => site.RequestCheque(Stage.S60, Day)).Code.ShouldBe("NotDrawn");

        site.SiteReceivedOn = Day.AddDays(5);
        site.ExecutiveDrawing = false;
        site.BlockerFor(Stage.S60, Day).ShouldBe(StageBlocker.NotDrawn);

        site.ExecutiveDrawing = true;

        site.DrawingsDoneOn.ShouldBe(Day.AddDays(5));
        site.BlockerFor(Stage.S60, Day).ShouldBe(StageBlocker.NoEstimate);
        Should.Throw<DomainException>(() => site.RequestCheque(Stage.S60, Day)).Code.ShouldBe("NoEstimate");

        site.ContractorId = Guid.NewGuid();
        site.BlockerFor(Stage.S60, Day).ShouldBe(StageBlocker.NoEstimate);
        (site.EstimateNumber, site.EstimateSubmittedOn) = ("12", Day);

        site.PreparationPassed.ShouldBeFalse();
        site.BlockerFor(Stage.S60, Day).ShouldBe(StageBlocker.None);
        Metrics(site, Day).Alerts.ShouldContain(SiteAlert.ChequeDue);
        Should.NotThrow(() => site.RequestCheque(Stage.S60, Day));
    }

    [Test]
    public void Stage80_WaitsForHandOver()
    {
        var site = PaidUpTo(Stage.S60, Day);
        site.IsDelivered = false;

        site.BlockerFor(Stage.S80, Day).ShouldBe(StageBlocker.NotDelivered);
        Metrics(site, Day).Alerts.ShouldNotContain(SiteAlert.ChequeDue);
        Should.Throw<DomainException>(() => site.RequestCheque(Stage.S80, Day)).Code.ShouldBe("NotDelivered");
        Should.Throw<DomainException>(() => site.RecordPayment(Stage.S80, Day, null)).Code.ShouldBe("NotDelivered");

        site.IsDelivered = true;

        Metrics(site, Day).Alerts.ShouldContain(SiteAlert.ChequeDue);
        Should.NotThrow(() => site.RequestCheque(Stage.S80, Day));
    }

    [Test]
    public void Stage90_WaitsTwoMonthsAfterTheHandOver_WheneverThe80WasPaid()
    {
        var site = PaidUpTo(Stage.S80, Day.AddDays(20));
        site.DeliveredOn = Day;
        var due = new DateOnly(2026, 5, 10);

        site.DueOn(Stage.S90).ShouldBe(due);
        site.BlockerFor(Stage.S90, due.AddDays(-1)).ShouldBe(StageBlocker.WaitingPeriod);
        Metrics(site, due.AddDays(-1)).Tranches.Single(t => t.Stage == Stage.S90).DueOn.ShouldBe(due);
        Metrics(site, due.AddDays(-1)).Alerts.ShouldNotContain(SiteAlert.ChequeDue);
        Should.Throw<DomainException>(() => site.RequestCheque(Stage.S90, due.AddDays(-1))).Code.ShouldBe("WaitingPeriod");

        Metrics(site, due).Alerts.ShouldContain(SiteAlert.ChequeDue);
        Should.NotThrow(() => site.RequestCheque(Stage.S90, due));
    }

    [Test]
    public void Stage90_WithNoHandOverDay_CountsFromThe80()
    {
        var site = PaidUpTo(Stage.S80, Day);

        site.DueOn(Stage.S90).ShouldBe(new DateOnly(2026, 5, 10));
    }

    [Test]
    public void FinalInvoice_IsMissingOnceTheDeviceIsInstalled()
    {
        var site = new Site { Name = "Site", PreparationWaived = true };
        Metrics(site, Day).Alerts.ShouldNotContain(SiteAlert.MissingInvoice);

        site.InstalledOn = Day;

        Metrics(site, Day).Alerts.ShouldContain(SiteAlert.MissingInvoice);
    }

    [Test]
    public void Stage100_WaitsForTheMoneyFromJapan()
    {
        var site = PaidUpTo(Stage.S90, Day);

        site.BlockerFor(Stage.S100, Day).ShouldBe(StageBlocker.FundsNotReceived);
        Should.Throw<DomainException>(() => site.RequestCheque(Stage.S100, Day)).Code.ShouldBe("FundsNotReceived");

        site.FundsReceivedOn = Day;

        Metrics(site, Day).Alerts.ShouldContain(SiteAlert.ChequeDue);
        Should.NotThrow(() => site.RequestCheque(Stage.S100, Day));
    }

    [Test]
    public void AChequeAlreadyRequested_CanStillBePaid_IfItsConditionIsLaterUnset()
    {
        var site = PaidUpTo(Stage.S60, Day);
        site.RequestCheque(Stage.S80, Day);
        site.IsDelivered = false;

        Should.NotThrow(() => site.RecordPayment(Stage.S80, Day, "123"));
    }

    [Test]
    public void ALaterStage_IsBlockedByTheUnpaidOneBeforeIt()
    {
        var site = NewSite();
        site.IsDelivered = true;

        site.BlockerFor(Stage.S80, Day).ShouldBe(StageBlocker.EarlierStageUnpaid);
    }
}
