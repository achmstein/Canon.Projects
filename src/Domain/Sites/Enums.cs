namespace Canon.Projects.Domain.Sites;

/// <summary>The four payment stages of a site. Each is paid to the contractor by its own cheque.</summary>
public enum Stage
{
    S60 = 60,
    S80 = 80,
    S90 = 90,
    S100 = 100,
}

/// <summary>Where one stage's cheque stands: not asked for yet, asked for, or paid (issued).</summary>
public enum PaymentStatus
{
    NotRequested = 0,
    Requested = 1,
    Paid = 2,
}

/// <summary>Where a site stands overall, derived from its four cheques.</summary>
public enum SitePhase
{
    /// <summary>No cheque paid or requested yet.</summary>
    NotStarted = 0,
    /// <summary>Some stages paid; the next cheque has not been requested.</summary>
    InProgress = 1,
    /// <summary>A cheque was requested and is waiting to be issued.</summary>
    AwaitingCheque = 2,
    /// <summary>All four stages paid.</summary>
    Completed = 3,
}

/// <summary>Why a stage's cheque cannot be requested yet. Each stage has its own condition.</summary>
public enum StageBlocker
{
    None = 0,
    /// <summary>The stage before it is not paid yet.</summary>
    EarlierStageUnpaid,
    /// <summary>Contractor 80% and air conditioning 100%: the site has not been handed over.</summary>
    NotDelivered,
    /// <summary>Contractor 90%: two months have not passed since the hand-over.</summary>
    WaitingPeriod,
    /// <summary>100%: our own money has not arrived from Japan.</summary>
    FundsNotReceived,
    /// <summary>Air conditioning 90%: the units have not been supplied and installed.</summary>
    NotInstalled,
    /// <summary>60%: the drawings are not finished and approved, or the site is not received.</summary>
    NotDrawn,
    /// <summary>60%: the contractor and the estimate, which it is paid to and worked out from, are not recorded yet.</summary>
    NoEstimate,
}

/// <summary>Whether the inspection found something on the site: a cable, a storage place, structural changes.</summary>
public enum FoundCheck
{
    NotChecked = 0,
    Found = 1,
    NotFound = 2,
}

/// <summary>What the inspection found of the air conditioning.</summary>
public enum AcCheck
{
    NotChecked = 0,
    Accepted = 1,
    /// <summary>Not technically acceptable. The inspection notes say why.</summary>
    Rejected = 2,
}

/// <summary>Who a site's cheques are paid to: the contractor (four stages) or the air conditioning supplier (two).</summary>
public enum PaymentTrack
{
    Contractor = 0,
    AirConditioning = 1,
}

public enum EpoxySupply
{
    None = 0,
    OnUs = 1,
    /// <summary>The client brings it (shown as "من العميل"). The name is kept because it is what the database stores.</summary>
    OnContractor = 2,
}

/// <summary>Things on a site that need someone's attention, most urgent first.</summary>
public enum SiteAlert
{
    /// <summary>A cheque was requested and has waited longer than the allowed days.</summary>
    ChequeOverdue,
    /// <summary>The next stage's condition is met and its cheque has not been requested yet.</summary>
    ChequeDue,
    /// <summary>No cheque has moved for longer than the allowed days, and none is requested.</summary>
    NoProgress,
    /// <summary>The final invoice is missing, so stage amounts are unknown.</summary>
    MissingInvoice,
    Duplicate,
    EpoxyQuantityMissing,
}
