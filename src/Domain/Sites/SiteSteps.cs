namespace Canon.Projects.Domain.Sites;

/// <summary>
/// What a site had recorded of its steps at one moment. Taken before an edit, so that
/// <see cref="Site.EnsureStepOrder"/> can tell what the edit records for the first time.
/// </summary>
public sealed record SiteSteps(bool Inspection, IReadOnlyList<bool> Preparation, bool Installed, bool Delivered)
{
    public static readonly SiteSteps None = new(false, [false, false, false, false, false], false, false);

    public static SiteSteps Of(Site site) => new(
        site.InspectedOn is not null || site.PowerCable != CableCheck.NotChecked || site.EarthCable != CableCheck.NotChecked || site.AcCondition != AcCheck.NotChecked,
        site.PreparationDays.Select(d => d is not null).ToList(),
        site.InstalledOn is not null,
        site.IsDelivered);
}
