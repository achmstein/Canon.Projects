namespace Canon.Projects.Domain.Sites;

/// <summary>
/// What a site had recorded of its steps at one moment. Taken before an edit, so that
/// <see cref="Site.EnsureStepOrder"/> can tell what the edit records for the first time.
/// </summary>
public sealed record SiteSteps(IReadOnlyList<bool> Drawings, IReadOnlyList<bool> Preparation, IReadOnlyList<bool> Entry, bool Finished, bool Installed, bool Delivered)
{
    public static readonly SiteSteps None = Of(new Site());

    public static SiteSteps Of(Site site) => new(
        [site.PreliminaryDrawing, site.RadiologyApprovedOn is not null, site.HospitalApprovedOn is not null, site.ExecutiveDrawing, site.SiteReceivedOn is not null],
        site.PreparationDays.Select(d => d is not null).ToList(),
        [site.DeviceEnteredOn is not null, site.ThirdParty.Count > 0],
        site.SiteFinishedOn is not null,
        site.InstalledOn is not null,
        site.IsDelivered);
}
