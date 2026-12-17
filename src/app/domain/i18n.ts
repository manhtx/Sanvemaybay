import type { SupportedCurrency } from "./currency";
import type { FunnelStepMetric } from "./funnelMetrics";
import type { PlanCapability, PlanTier } from "./planTiers";
import type { CapabilityName, HealthStatus } from "./productionHealth";
import type { WebVitalStatus } from "./webVitalsSummary";

export const SUPPORTED_LOCALES = ["vi", "en"] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "vi";
export const LOCALE_STORAGE_KEY = "farely.locale";
export const LOCALE_CHANGE_EVENT = "farely:locale-change";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface LocaleDictionary {
  nav: {
    ariaLabel: string;
    brandAriaLabel: string;
    findFlights: string;
    calendar90d: string;
    travelCalendar: string;
    exploreCheap: string;
    tripAdvisor: string;
    tet2027: string;
    deals: string;
    watchAlerts: string;
    createAlert: string;
    exploreAriaLabel: string;
    accountAriaLabel: string;
    openMenu: string;
    closeMenu: string;
    authAction: string;
    languageToggleAriaLabel: string;
    languageLabelVi: string;
    languageLabelEn: string;
    currencySelectorAriaLabel: string;
    currencyLabels: Record<SupportedCurrency, string>;
    skipToContent: string;
  };
  bottomNav: {
    ariaLabel: string;
    search: string;
    deals: string;
    watch: string;
    saved: string;
  };
  footer: {
    tagline: string;
    links: {
      deals: string;
      calendar90d: string;
      exploreCheap: string;
      travelCalendar: string;
      tet2027: string;
      search: string;
      advisor: string;
      watch: string;
      saved: string;
      metrics: string;
      privacy: string;
      terms: string;
      support: string;
    };
    copyright: string;
    freshnessDisclosure: string;
    affiliateDisclosure: string;
    currencyDisclosure: string;
  };
  freshness: {
    recent: string;
    underOneHour: string;
    hoursAgoPrefix: string;
    hoursAgoSuffix: string;
    staleWarning: string;
  };
  confidence: {
    high: string;
    medium: string;
    low: string;
  };
  disclosures: {
    affiliateBadge: string;
    affiliateSummary: string;
    currencyReferencePrefix: string;
    currencyDisclaimer: string;
  };
  home: {
    heroBadge: string;
    heroTitleLead: string;
    heroTitleHighlight: string;
    heroSubtitle: string;
    ctaDeals: string;
    ctaCalendar90d: string;
    ctaTravelCalendar: string;
    ctaTripAdvisor: string;
    ctaTet2027: string;
    ctaCreateAlert: string;
    originLabel: string;
    destinationLabel: string;
    destinationPlaceholder: string;
    departDateLabel: string;
    returnDateLabel: string;
    searchSubmitAriaLabel: string;
    categories: {
      all: string;
      domestic: string;
      asia: string;
      eastAsia: string;
      direct: string;
      deepDiscount: string;
    };
    detailedFilters: string;
    feedTitleQualified: string;
    feedTitleLowest: string;
    feedSubtitleQualifiedPrefix: string;
    feedSubtitleQualifiedSuffix: string;
    feedSubtitleLowest: string;
    staleBannerTitle: string;
    staleBannerHoursPrefix: string;
    staleBannerHoursSuffix: string;
    staleBannerBody: string;
    emptyTitle: string;
    emptyBody: string;
    emptyCta: string;
    promoValidUntilPrefix: string;
    promoMinFarePrefix: string;
    promoNoMinFare: string;
    promoMoreSuffix: string;
    promoSourcePrefix: string;
    principlesTitle: string;
    principlesSubtitle: string;
    principle1Title: string;
    principle1Body: string;
    principle2Title: string;
    principle2Body: string;
    principle3Title: string;
    principle3Body: string;
  };
  dealCard: {
    confidenceHigh: string;
    confidenceMedium: string;
    confidenceLow: string;
    watchAriaLabel: string;
    removeBookmarkAriaLabel: string;
    saveBookmarkAriaLabel: string;
    cardAriaPrefix: string;
    cardAriaTo: string;
    imageAltFrom: string;
    internationalFallback: string;
    needsVerification: string;
    nonstop: string;
    stopSingular: string;
    stopPlural: string;
    roundTripPassenger: string;
    oneWayPassenger: string;
    departPrefix: string;
    savedPriceLabel: string;
    priceChangeLabel: string;
    priceUnchanged: string;
    awaitingRescan: string;
    insufficientHistory: string;
    detailsCta: string;
  };
  dealsPage: {
    title: string;
    subtitleLoading: string;
    subtitleEmpty: string;
    subtitleQualifiedPrefix: string;
    subtitleQualifiedMiddle: string;
    subtitleQualifiedSuffix: string;
    subtitleLowestPrefix: string;
    subtitleLowestSuffix: string;
    createAlert: string;
    filtersButton: string;
    originLabel: string;
    allOrigins: string;
    monthLabel: string;
    allMonths: string;
    monthOptionPrefix: string;
    budgetLabel: string;
    allBudgets: string;
    budgetUnderPrefix: string;
    stopsLabel: string;
    directOnlyActive: string;
    allStops: string;
    sortLabel: string;
    sortOptions: {
      score: string;
      personalized: string;
      discount: string;
      price_asc: string;
      date_near: string;
    };
    staleBannerTitle: string;
    staleBannerAgePrefix: string;
    staleBannerAgeSuffix: string;
    staleBannerBody: string;
    monitoringBannerTitle: string;
    monitoringBannerBody: string;
    monitoringBannerCta: string;
    showingPrefix: string;
    showingOf: string;
    showingSuffix: string;
    personalizedNote: string;
    pageLabel: string;
    loadingText: string;
    emptyTitle: string;
    emptyBody: string;
    promoValidUntilPrefix: string;
    promoMinFarePrefix: string;
    promoNoMinFare: string;
    promoMoreSuffix: string;
    prevPageAriaLabel: string;
    nextPageAriaLabel: string;
    baggageToggleLabel: string;
    baggageToggleActive: string;
    baggageTariffNote: string;
    baggageIncludedLabel: string;
    baggageFeePrefix: string;
    baggageEstimatedPrefix: string;
    baggageUnknownLabel: string;
    baggageTotalPrefix: string;
    baggageSourcePrefix: string;
    baggageUpdatedPrefix: string;
    tripMatrixTitle: string;
    tripMatrixSubtitlePrefix: string;
    tripMatrixSubtitleAnd: string;
    tripMatrixCombosSuffix: string;
    tripMatrixCheapestPrefix: string;
    tripMatrixDepartureCol: string;
    tripMatrixDurationSuffix: string;
    tripMatrixOutboundFromPrefix: string;
    tripMatrixReturnPrefix: string;
    tripMatrixDaysUnit: string;
    tripMatrixAriaDepart: string;
    tripMatrixAriaReturn: string;
    tripMatrixAriaTotal: string;
    tripMatrixAriaUpdated: string;
    tripMatrixAriaNoPair: string;
    tripMatrixNeedsVerificationTitle: string;
    tripMatrixSelectedTitle: string;
    tripMatrixOutboundLegLabel: string;
    tripMatrixReturnLegLabel: string;
    tripMatrixApplyDatesButton: string;
    loadErrorTitle: string;
    loadErrorBody: string;
    retryCta: string;
  };
  searchPage: {
    allDestinations: string;
    bkkMetroLabel: string;
    tyoMetroLabel: string;
    badgeLiveAndHistory: string;
    badgeObservedOnly: string;
    title: string;
    subtitlePrefix: string;
    subtitleSuffix: string;
    createAlert: string;
    originLabel: string;
    destinationLabel: string;
    destinationPlaceholder: string;
    departRangeLabel: string;
    departFromAriaLabel: string;
    departToAriaLabel: string;
    budgetLabel: string;
    stopsLabel: string;
    stopsOptions: {
      direct: string;
      oneStop: string;
      twoPlusStops: string;
    };
    durationLabel: string;
    durationOptions: {
      unlimited: string;
      hours3: string;
      hours5: string;
      hours8: string;
      hours12: string;
    };
    scanningButton: string;
    directSearchButton: string;
    resultsCountSuffix: string;
    summaryOriginPrefix: string;
    summaryBudgetPrefix: string;
    providerUnavailableNotice: string;
    emptyTitle: string;
    emptyBody: string;
    emptyCtaPrefix: string;
    selfTransferTitle: string;
    selfTransferSubtitle: string;
    selfTransferCountSuffix: string;
    riskLevels: {
      low: string;
      medium: string;
      high: string;
    };
    connectionPrefix: string;
    minutesSuffix: string;
    totalDurationPrefix: string;
    separateTicketPrefix: string;
    airportChangeBadge: string;
    visaTransitBadge: string;
    confirmationCheckboxLabel: string;
    baggageToggleLabel: string;
    baggageToggleActive: string;
    baggageTariffNote: string;
    baggageIncludedLabel: string;
    baggageFeePrefix: string;
    baggageEstimatedPrefix: string;
    baggageUnknownLabel: string;
    baggageTotalPrefix: string;
    baggageSourcePrefix: string;
    baggageUpdatedPrefix: string;
    tripMatrixTitle: string;
    tripMatrixSubtitlePrefix: string;
    tripMatrixSubtitleAnd: string;
    tripMatrixCombosSuffix: string;
    tripMatrixCheapestPrefix: string;
    tripMatrixDepartureCol: string;
    tripMatrixDurationSuffix: string;
    tripMatrixOutboundFromPrefix: string;
    tripMatrixReturnPrefix: string;
    tripMatrixDaysUnit: string;
    tripMatrixAriaDepart: string;
    tripMatrixAriaReturn: string;
    tripMatrixAriaTotal: string;
    tripMatrixAriaUpdated: string;
    tripMatrixAriaNoPair: string;
    tripMatrixNeedsVerificationTitle: string;
    tripMatrixSelectedTitle: string;
    tripMatrixOutboundLegLabel: string;
    tripMatrixReturnLegLabel: string;
    tripMatrixApplyDatesButton: string;
    promoValidUntilPrefix: string;
    promoMinFarePrefix: string;
    promoNoMinFare: string;
    promoMoreSuffix: string;
    promoSourcePrefix: string;
    promoDisclaimer: string;
    userPromoTitle: string;
    userPromoAssumptionBadge: string;
    userPromoLabelField: string;
    userPromoLabelPlaceholder: string;
    userPromoKindField: string;
    userPromoKindFixed: string;
    userPromoKindPercent: string;
    userPromoAmountField: string;
    userPromoAmountPlaceholderFixed: string;
    userPromoAmountPlaceholderPercent: string;
    userPromoMaxField: string;
    userPromoMinFareField: string;
    userPromoClearButton: string;
    userPromoDefaultProvider: string;
    userPromoPostFarePrefix: string;
    userPromoAdjustedWith20kgPrefix: string;
    userPromoAdjustedTrueCostPrefix: string;
    userPromoNotMatchedLabel: string;
    userPromoMinFareUnmatchedLabel: string;
    userPromoInvalidPrefix: string;
    userPromoInvalidGeneric: string;
    userPromoDisclosure: string;
  };
  explorePage: {
    heroBadge: string;
    heroTitlePrefix: string;
    heroOriginAll: string;
    heroWindowAll: string;
    heroWindowMonthPrefix: string;
    heroSubtitle: string;
    originLabel: string;
    originGroupVietnam: string;
    originGroupRegional: string;
    originGroupGlobal: string;
    originLabels: {
      HAN: string;
      SGN: string;
      DAD: string;
      HPH: string;
      CXR: string;
      PQC: string;
      ALL: string;
    };
    monthLabel: string;
    allMonthsOption: string;
    monthOptionPrefix: string;
    budgetLabel: string;
    budgetOptions: {
      unlimited: string;
      under2m: string;
      under3_5m: string;
      under5m: string;
      under10m: string;
    };
    queryLabel: string;
    queryPlaceholder: string;
    regionalHubsLabel: string;
    globalHubsLabel: string;
    referenceCurrencyLabel: string;
    referenceConversionPrefix: string;
    fixedRateLabel: string;
    updatedLabel: string;
    include20kgLabel: string;
    foundCountPrefix: string;
    foundCountSuffix: string;
    matrixTitle: string;
    matrixSubtitle: string;
    matrixIncludes20kg: string;
    matrixOriginHeader: string;
    emptyTitle: string;
    emptyBody: string;
    emptyClearButton: string;
    emptyRouteCalendarLink: string;
    cheapestRankSuffix: string;
    directAvailableBadge: string;
    departFromPrefix: string;
    departDatePrefix: string;
    optionsSuffix: string;
    visaStatus: {
      DOMESTIC: string;
      VISA_EXEMPT: string;
      VISA_EXEMPT_DAYS_PREFIX: string;
      VISA_EXEMPT_DAYS_SUFFIX: string;
      EVISA_OR_CONDITIONAL: string;
      VISA_REQUIRED: string;
      UNKNOWN: string;
    };
    visaFilterLabel: string;
    visaFilterOptions: {
      ALL: string;
      DOMESTIC_OR_VISA_FREE: string;
      EVISA_INCLUDED: string;
    };
    destinationCostAssumedLabel: string;
    destinationCostUnknownLabel: string;
    destinationCostUnknownValue: string;
    destinationCostPerNightSuffix: string;
    destinationCostNightsLabel: string;
    totalWith20kgPrefix: string;
    lowestFarePrefix: string;
    referenceTag: string;
    baseFareLabel: string;
    hoursAgoSuffix: string;
    calendar90dCta: string;
    viewCheapestCta: string;
    loadErrorTitle: string;
    loadErrorBody: string;
    retryCta: string;
  };
  watchPage: {
    title: string;
    subtitle: string;
    totalRoutesLabel: string;
    createWatchCta: string;
    consentPrefix: string;
    consentMiddle: string;
    consentAnd: string;
    privacyPolicyLink: string;
    termsOfServiceLink: string;
    loadingText: string;
    emptyTitle: string;
    emptyBody: string;
    emptyCta: string;
    deleteConfirm: string;
    statusDegraded: string;
    badgeTargetMet: string;
    badgeAboveTarget: string;
    badgeNoRecentData: string;
    lastCheckedPending: string;
    lastCheckedJustNow: string;
    minutesAgoSuffix: string;
    hoursAgoSuffix: string;
    daysAgoSuffix: string;
    datePrefix: string;
    dateToSeparator: string;
    anyDates: string;
    maxStopsPrefix: string;
    maxStopsSuffix: string;
    alertEmailPrefix: string;
    resumeTitle: string;
    pauseTitle: string;
    resumeLabel: string;
    pauseLabel: string;
    viewMatchedTitle: string;
    viewMatchedLabel: string;
    viewDealsTitle: string;
    viewDealsLabel: string;
    deleteLabel: string;
    targetLabel: string;
    anyPriceDrop: string;
    lowestObservedLabel: string;
    awaitingScan: string;
    cheaperThanTargetPrefix: string;
    exactTarget: string;
    aboveTargetPrefix: string;
    lastCheckedLabel: string;
    statusLabel: string;
    statusMatched: string;
    statusNoNewScan: string;
    statusActive: string;
    baggageToggleLabel: string;
    baggageToggleActive: string;
    baggageTariffNote: string;
    lowestObservedWithBaggageLabel: string;
    baggageFeeIncludedPrefix: string;
    baggageIncludedZeroLabel: string;
    quotaStatusPrefix: string;
    quotaLimitNoticeTitle: string;
    quotaLimitNoticeBody: string;
  };
  savedPage: {
    title: string;
    subtitle: string;
    itineraryCountSuffix: string;
    loadingText: string;
    emptyBody: string;
    emptyCta: string;
    airlineUpdating: string;
    expiresFromSaved: string;
    savedInsightReason: string;
    savedInsightTag: string;
    savedInsightRiskDetails: string;
    savedInsightNote: string;
    tripPlansAriaLabel: string;
    tripPlansTitle: string;
    tripPlansSubtitle: string;
    tripPlansCountSuffix: string;
    openAdvisorCta: string;
    tripPlansEmptyBody: string;
    tripPlansEmptyCta: string;
    departFromPrefix: string;
    budgetPrefix: string;
    daysUnit: string;
    travelersUnit: string;
    savedOnPrefix: string;
    continueInAdvisor: string;
    copyButton: string;
    copiedButton: string;
    downloadMdButton: string;
    downloadJsonButton: string;
    deleteButton: string;
    copyAriaPrefix: string;
    downloadMdAriaPrefix: string;
    downloadJsonAriaPrefix: string;
    deleteAriaPrefix: string;
    exportDisclaimer: string;
    clipboardUnavailablePrefix: string;
    clipboardUnavailableSuffix: string;
    copiedNoticePrefix: string;
    copiedNoticeSuffix: string;
    copyFailedPrefix: string;
    copyFailedSuffix: string;
    downloadedNoticePrefix: string;
    comparisonAriaLabel: string;
    comparisonTitle: string;
    comparisonSubtitlePrefix: string;
    comparisonSubtitleSuffix: string;
    dominatedCountSuffix: string;
    colItinerary: string;
    colTicketPrice: string;
    colRealTotal: string;
    colDuration: string;
    colStops: string;
    colRisk: string;
    colRefundPolicy: string;
    colTradeoff: string;
    lowestTotalCostBadge: string;
    dominatedBadge: string;
    nonstopLabel: string;
    stopsSuffix: string;
    unknownLabel: string;
    unknownRefundPolicy: string;
    cheapestReferenceNote: string;
    durationMinutesUnit: string;
    riskLow: string;
    riskMedium: string;
    riskHigh: string;
    tripBudgetTitle: string;
    nightsUnit: string;
    tripBudgetSubtitle: string;
    nightsSelectorLabel: string;
    customNightsSrOnly: string;
    customNightsAriaLabel: string;
    lowestBudgetBadge: string;
    partialEstimatePrefix: string;
    partialEstimateSuffix: string;
    totalEstimatedBudgetPrefix: string;
    insufficientData: string;
    epistemicObserved: string;
    epistemicUserAdjusted: string;
    epistemicUnknown: string;
    epistemicAssumed: string;
    epistemicFooterPrefix: string;
    epistemicFooterMiddle1: string;
    epistemicFooterMiddle2: string;
    epistemicFooterSuffix: string;
    budgetCategoryLabels: {
      flight: string;
      lodging: string;
      daily_living: string;
      visa_entry: string;
      insurance: string;
      contingency: string;
    };
  };
  authAndLegal: {
    auth: {
      title: string;
      subtitle: string;
      signedInEmailLabel: string;
      fallbackUserLabel: string;
      manageWatchLink: string;
      savedDealsLink: string;
      signOutButton: string;
      signedOutMessage: string;
      newPasswordLabel: string;
      newPasswordPlaceholderPrefix: string;
      newPasswordPlaceholderSuffix: string;
      accountEmailLabel: string;
      emailAriaLabel: string;
      forgotPasswordHint: string;
      emailLabel: string;
      passwordLabel: string;
      passwordAriaLabel: string;
      forgotPasswordLink: string;
      passwordMinLengthPrefix: string;
      passwordMinLengthSuffix: string;
      consentPrefix: string;
      consentAgeSuffix: string;
      privacyPolicyLink: string;
      consentAnd: string;
      termsOfServiceLink: string;
      consentPeriod: string;
      submitSignIn: string;
      submitSignUp: string;
      submitForgotPassword: string;
      submitResetPassword: string;
      switchToSignUp: string;
      switchToSignIn: string;
      backToSignIn: string;
      continueWithoutAuth: string;
      supabaseNotConfiguredError: string;
      invalidEmailError: string;
      resetEmailSendError: string;
      resetEmailSentMessage: string;
      newPasswordTooShortPrefix: string;
      newPasswordTooShortSuffix: string;
      passwordUpdateError: string;
      passwordUpdatedMessage: string;
      signUpConfirmEmailMessage: string;
      signInSuccessMessage: string;
    };
    privacy: {
      eyebrow: string;
      title: string;
      updatedAt: string;
      fareDataTitle: string;
      fareDataBody: string;
      userDataTitle: string;
      userDataBody: string;
      usageAnalyticsTitle: string;
      usageAnalyticsBody: string;
      purposeSharingTitle: string;
      purposeSharingBody: string;
      subProcessorsTitle: string;
      subProcessorsIntro: string;
      subProcessors: {
        supabase: string;
        turnstile: string;
        resend: string;
        telegram: string;
        github: string;
      };
      crossBorderTitle: string;
      crossBorderBody: string;
      retentionTitle: string;
      retentionIntroPrefix: string;
      retentionIntroSuffix: string;
      retentionWindows: {
        rateLimitsWindow: string;
        rateLimitsBefore: string;
        rateLimitsAfter: string;
        flightsWindow: string;
        flightsBefore: string;
        flightsAfter: string;
        alertsWindow: string;
        alertsBefore: string;
        alertsAfter: string;
        eventsWindow: string;
        eventsBefore: string;
        eventsMiddle: string;
        eventsAfter: string;
        deliveriesWindow: string;
        deliveriesBefore: string;
        deliveriesMiddle: string;
        deliveriesAfter: string;
      };
      aiDisclaimerTitle: string;
      aiDisclaimerBody: string;
      dataRightsTitle: string;
      dataRightsBody: string;
      contactTitle: string;
      contactPrefix: string;
      contactPeriod: string;
      termsLink: string;
    };
    terms: {
      eyebrow: string;
      title: string;
      updatedAt: string;
      minAgeTitle: string;
      minAgeBody: string;
      scopeTitle: string;
      scopeBody: string;
      pricingTitle: string;
      pricingBody: string;
      alertsTitle: string;
      alertsBody: string;
      acceptableUseTitle: string;
      acceptableUseBody: string;
      thirdPartyLinksTitle: string;
      thirdPartyLinksBody: string;
      affiliateDisclosureTitle: string;
      affiliateDisclosureBody: string;
      supportTitle: string;
      supportPrefix: string;
      supportPeriod: string;
      privacyLink: string;
    };
  };
  dealDetail: {
    notFoundTitle: string;
    backToDeals: string;
    flightPrefix: string;
    toConnector: string;
    shareAction: string;
    saveAction: string;
    savedAction: string;
    directFlight: string;
    stopsSuffix: string;
    roundTripAdult: string;
    oneWayAdult: string;
    calendar90d: string;
    tripAdvisorCta: string;
    travelCalendarCta: string;
    heroFlightAltSuffix: string;
    heroDirectBadge: string;
    heroStopsSuffix: string;
    operatedBy: string;
    cabinEconomy: string;
    roundTrip: string;
    oneWay: string;
    cheaperAltTitle: string;
    cheaperAltLowerPrefix: string;
    cheaperAltCta: string;
    amenitiesTitle: string;
    carryOn7kg: string;
    durationPrefix: string;
    instantConfirm: string;
    itineraryTitle: string;
    sameDayArrival: string;
    matchedPromosTitle: string;
    matchedPromosSubtitle: string;
    estimatedSavingPrefix: string;
    validUntilPrefix: string;
    minFarePrefix: string;
    sourcePrefix: string;
    userPromoTitle: string;
    userPromoBadgeSuffix: string;
    userPromoSubtitle: string;
    userPromoReset: string;
    userPromoLabelField: string;
    userPromoLabelPlaceholder: string;
    userPromoKindField: string;
    userPromoKindFixed: string;
    userPromoKindPercent: string;
    userPromoAmountPercentField: string;
    userPromoAmountFixedField: string;
    userPromoAmountPercentPlaceholder: string;
    userPromoAmountFixedPlaceholder: string;
    userPromoCapField: string;
    userPromoCapPlaceholder: string;
    userPromoMinFareField: string;
    userPromoObservedFareLabel: string;
    userPromoSavingLabel: string;
    userPromoAdjustedTotalLabel: string;
    budgetTitlePrefix: string;
    nightsLabel: string;
    daysLabel: string;
    budgetSubtitlePrefix: string;
    budgetReset: string;
    observedFlightTitle: string;
    observedFlightBadge: string;
    observedFlightNotePrefix: string;
    observedFlightNoteTravelers: string;
    observedFlightNoteSuffix: string;
    unknownLabel: string;
    nightsInputLabel: string;
    decreaseNightsAria: string;
    increaseNightsAria: string;
    travelersInputLabel: string;
    decreaseTravelersAria: string;
    increaseTravelersAria: string;
    accommodationField: string;
    mealsTransportField: string;
    visaFeeField: string;
    insuranceField: string;
    assumptionPlaceholder: string;
    contingencyField: string;
    epistemicBadges: {
      OBSERVED_FLIGHT: string;
      USER_ADJUSTED: string;
      UNKNOWN: string;
      ASSUMED_REFERENCE: string;
    };
    budgetCategoryLabels: {
      flight: string;
      lodging: string;
      daily_living: string;
      visa_entry: string;
      insurance: string;
      contingency: string;
    };
    budgetAssumptionNote: string;
    budgetEpistemicDisclaimer: string;
    summaryFlightLabel: string;
    summaryDestinationPrefix: string;
    summaryTotalPrefix: string;
    insufficientData: string;
    hotelTitlePrefix: string;
    roomsLabel: string;
    hotelSubtitlePrefix: string;
    hotelEpistemicBadgeText: string;
    hotelSeasons: {
      flight_date: string;
      low: string;
      shoulder: string;
      peak: string;
    };
    hotelSeasonLabels: {
      low: string;
      shoulder: string;
      peak: string;
    };
    hotelRoomsAssumptionPrefix: string;
    hotelRoomsAssumptionSuffix: string;
    hotelTierLabels: {
      budget: string;
      three_star: string;
      four_star: string;
      overnight_transit: string;
    };
    hotelTierDescriptions: {
      budget: string;
      three_star: string;
      four_star: string;
      overnight_transit: string;
    };
    hotelTierAssumptionLabel: string;
    hotelBalancedBadge: string;
    hotelPerNightSuffix: string;
    hotelTransitSingleNightPrefix: string;
    hotelTotalPrefix: string;
    hotelTransitTitle: string;
    transitStatuses: {
      RECOMMENDED: string;
      CHECK_LAYOVER: string;
      NOT_NEEDED: string;
    };
    overnightTransitReasons: {
      RECOMMENDED: string;
      CHECK_LAYOVER: string;
      NOT_NEEDED: string;
    };
    overnightTransitGuidances: {
      RECOMMENDED: string;
      CHECK_LAYOVER: string;
      NOT_NEEDED: string;
    };
    hotelTransitCostPrefix: string;
    hotelAssumptionNote: string;
    nonLiveHotelDisclosure: string;
    visaTitle: string;
    visaDestinationPrefix: string;
    visaStatuses: {
      DOMESTIC: string;
      VISA_EXEMPT: string;
      EVISA_OR_CONDITIONAL: string;
      VISA_REQUIRED: string;
      UNKNOWN: string;
    };
    visaStatusSummaries: {
      DOMESTIC: string;
      VISA_EXEMPT: string;
      EVISA_OR_CONDITIONAL: string;
      VISA_REQUIRED: string;
      UNKNOWN: string;
    };
    visaEntryNotesByStatus: {
      DOMESTIC: string;
      VISA_EXEMPT: string;
      EVISA_OR_CONDITIONAL: string;
      VISA_REQUIRED: string;
      UNKNOWN: string;
    };
    visaMaxStayLabel: string;
    visaMaxStayDaysPrefix: string;
    visaDomesticUnlimited: string;
    visaPassportLabel: string;
    visaPassportValidityPrefix: string;
    monthsUnit: string;
    visaFeeSuffix: string;
    visaConnectionPrompt: string;
    connectionTypes: {
      DIRECT: string;
      PROTECTED_LAYOVER: string;
      SELF_TRANSFER: string;
      SEPARATE_TICKET: string;
    };
    transitWarningSelfTransfer: string;
    transitWarningLayover: string;
    transitWarningSelfTransferDetail: string;
    transitWarningLayoverDetail: string;
    transitChecklistHeading: string;
    transitChecklistItems: string[];
    visaEpistemicDisclaimer: string;
    priceHistoryTitle: string;
    priceHistorySubtitle: string;
    priceHistoryEmpty: string;
    perPassenger: string;
    discountPrefix: string;
    routeLabel: string;
    departDateLabel: string;
    affiliateBadge: string;
    ctaAffiliate: string;
    ctaGoogleFlights: string;
    disclosureAffiliate: string;
    disclosureNonAffiliate: string;
    baseFareLabel: string;
    taxesFeesLabel: string;
    includedLabel: string;
    estimatedSavingLabel: string;
    totalPaymentLabel: string;
    referenceSuffix: string;
    watchButton: string;
    evidenceHeading: string;
    evidencePrinciple: string;
    mobileDiscountPrefix: string;
    mobileObservedFare: string;
    mobileWatchAria: string;
    mobileCtaAffiliate: string;
    mobileCtaDefault: string;
  };
  hiddenCostAnalyzer: {
    title: string;
    subtitle: string;
    toggle20kgPrefix: string;
    legsRoundTrip: string;
    legsOneWay: string;
    fairComparisonTitle: string;
    internationalRoute: string;
    domesticRoute: string;
    totalWith20kgPrefix: string;
    directionRoundTrip: string;
    directionOneWay: string;
    observedFareLabel: string;
    bag20kgPrefix: string;
    legsUnit: string;
    offLabel: string;
    included23kg: string;
    vnCarrierLabel: string;
    vnZero20kgBadge: string;
    vnReferenceFareLabel: string;
    vnReferenceFareAria: string;
    vnReferenceFarePlaceholder: string;
    verdictCheaperPrefix: string;
    verdictCheaperMiddle: string;
    verdictVnCheaperPrefix: string;
    verdictEqual: string;
    tariffSourceLabel: string;
    tariffUpdatedLabel: string;
    referencePerLegPrefix: string;
    referencePerLegUpdatedPrefix: string;
    vnReferenceZeroNote: string;
    knownSectionTitle: string;
    knownSectionBadge: string;
    observedBaseFareLabel: string;
    includedLabel: string;
    estimatedSectionTitle: string;
    estimatedSectionBadge: string;
    userEstimatePrompt: string;
    userFields: {
      baggage: string;
      seat: string;
      payment: string;
    };
    unknownSectionTitle: string;
    unknownSectionBadge: string;
    feeCategories: {
      fare: string;
      taxes_fees: string;
      checked_baggage: string;
      carry_on: string;
      seat_selection: string;
      payment_fee: string;
    };
    totalEstimatedLabel: string;
    totalCostLabel: string;
    totalSubnote: string;
    originalObservedPrefix: string;
    epistemicDisclaimer: string;
  };
  aiInsightPanel: {
    title: string;
    subtitle: string;
    reasonTitle: string;
    riskLevelLabel: string;
    riskLabels: {
      low: string;
      medium: string;
      high: string;
    };
    recommendationTitle: string;
    recommendations: {
      buy_now: string;
      wait: string;
      book_alternative: string;
    };
    savingScoreLabel: string;
    scoreMinLabel: string;
    scoreMaxLabel: string;
    expiresPrefix: string;
    seatsLeftPrefix: string;
    seatsLeftSuffix: string;
  };
  watchModal: {
    closeAriaLabel: string;
    eyebrow: string;
    dateWindowPrefix: string;
    oneWayBadge: string;
    originLabel: string;
    destinationLabel: string;
    targetLabel: string;
    targetInputAriaLabel: string;
    latestPricePrefix: string;
    discount5: string;
    discount10: string;
    discount15: string;
    notifyViaLabel: string;
    channelEmail: string;
    channelEmailTelegram: string;
    emailPlaceholder: string;
    telegramAriaLabel: string;
    telegramPlaceholder: string;
    advancedToggle: string;
    frequencyLabel: string;
    frequencyInstant: string;
    frequencyDaily: string;
    maxStopsLabel: string;
    maxStopsAny: string;
    maxStopsDirect: string;
    maxStopsOne: string;
    noSpamNote: string;
    submittingButton: string;
    submitButton: string;
    successTitle: string;
    successNotifyPrefix: string;
    successRoutePrefix: string;
    successPricePrefix: string;
    successPriceSuffix: string;
    validationInvalidEmail: string;
    validationSameAirport: string;
    validationInvalidTarget: string;
    validationInvalidTelegram: string;
    consentPrefix: string;
    consentMiddle: string;
    consentAnd: string;
    privacyPolicyLink: string;
    termsOfServiceLink: string;
    validationConsentRequired: string;
    submitErrorFallback: string;
    submitExceptionFallback: string;
    airports: {
      HAN: string;
      SGN: string;
      DAD: string;
      PQC: string;
      CXR: string;
      HUI: string;
      HPH: string;
      BKK: string;
      SIN: string;
      ICN: string;
      TPE: string;
      KUL: string;
      NRT: string;
      HKG: string;
    };
  };
  tripAdvisor: {
    title: string;
    subtitle: string;
    originLabel: string;
    originAriaLabel: string;
    budgetLabel: string;
    budgetAriaLabel: string;
    daysLabel: string;
    daysAriaLabel: string;
    travelersLabel: string;
    travelersAriaLabel: string;
    seasonLabel: string;
    seasonAriaLabel: string;
    seasonOptions: {
      auto: string;
      low: string;
      shoulder: string;
      peak: string;
    };
    hotelTierLabel: string;
    hotelTierAriaLabel: string;
    hotelTierOptions: {
      budget: string;
      three_star: string;
      four_star: string;
    };
    submitCta: string;
    savePlanCta: string;
    savePlanInvalidError: string;
    savePlanSuccessPrefix: string;
    loadPlanSuccessPrefix: string;
    daysUnit: string;
    nightsUnit: string;
    travelersUnit: string;
    roomsUnit: string;
    monthsUnit: string;
    savedPlansAriaLabel: string;
    savedPlansTitle: string;
    savedPlansEmpty: string;
    loadPlanCta: string;
    loadPlanAriaPrefix: string;
    removePlanCta: string;
    removePlanAriaPrefix: string;
    loadingText: string;
    loadErrorText: string;
    emptyPrefix: string;
    emptyDefaultOrigin: string;
    emptyMiddle: string;
    emptySuffix: string;
    nonLiveHotelDisclosure: string;
    partialEstimateWarning: string;
    observedFlightLabel: string;
    destinationCostLabel: string;
    estimatedTotalLabel: string;
    breakdownTitle: string;
    unknownAmountLabel: string;
    epistemicBadges: {
      OBSERVED_FLIGHT: string;
      ASSUMED_REFERENCE: string;
      USER_ADJUSTED: string;
      UNKNOWN: string;
    };
    budgetCategoryLabels: {
      flight: string;
      lodging: string;
      daily_living: string;
      visa_entry: string;
      insurance: string;
      contingency: string;
    };
    hotelSectionTitle: string;
    hotelAssumedBadge: string;
    hotelSeasonLabels: {
      low: string;
      shoulder: string;
      peak: string;
    };
    hotelTierLabels: {
      budget: string;
      three_star: string;
      four_star: string;
      overnight_transit: string;
    };
    hotelPerNightSuffix: string;
    hotelTransitSingleNightPrefix: string;
    hotelTotalPrefix: string;
    overnightTransitPrefix: string;
    overnightTransitNeededReason: string;
    overnightTransitNeededGuidance: string;
    overnightTransitNotNeededReason: string;
    overnightTransitNotNeededGuidance: string;
    visaSectionTitle: string;
    visaStatusLabels: {
      DOMESTIC: string;
      VISA_EXEMPT: string;
      EVISA_OR_CONDITIONAL: string;
      VISA_REQUIRED: string;
      UNKNOWN: string;
    };
    visaUnknownFee: string;
    visaMaxStayLabel: string;
    visaMaxStayDaysPrefix: string;
    visaDomesticUnlimited: string;
    visaPassportLabel: string;
    visaPassportValidityPrefix: string;
    transitWarningSelfTransfer: string;
    transitWarningLayover: string;
    visaDisclaimerPrefix: string;
    visaDisclaimerSuffix: string;
    budgetAssumptionNote: string;
    hotelAssumptionNote: string;
    epistemicDisclaimerNote: string;
    budgetRemainingLabel: string;
    viewDealCta: string;
    shareExportHint: string;
    copySummaryCta: string;
    copiedSummaryCta: string;
    downloadMdCta: string;
    downloadJsonCta: string;
    copySummaryAriaPrefix: string;
    downloadMdAriaPrefix: string;
    downloadJsonAriaPrefix: string;
    clipboardUnavailablePrefix: string;
    clipboardUnavailableSuffix: string;
    copiedNoticePrefix: string;
    copiedNoticeSuffix: string;
    copyFailedPrefix: string;
    copyFailedSuffix: string;
    downloadedNoticePrefix: string;
  };
  routeCalendar: {
    heroBadge: string;
    titlePrefix: string;
    subtitle: string;
    originAriaLabel: string;
    destinationAriaLabel: string;
    fromPrefix: string;
    toPrefix: string;
    directOnly: string;
    createAlertCta: string;
    popularRoutesLabel: string;
    viewModeAriaLabel: string;
    viewHeatmap: string;
    viewMatrix: string;
    lowestPrice90dLabel: string;
    awaitingScan: string;
    departDatePrefix: string;
    medianObservedLabel: string;
    observedDaysSuffix: string;
    cheapestComboLabel: string;
    departShort: string;
    returnShort: string;
    daysUnit: string;
    medianComboLabel: string;
    freshCombosSuffix: string;
    heatmapScaleTitle: string;
    tierCheapest: string;
    tierLow: string;
    tierTypical: string;
    tierHigh: string;
    selectedDatePrefix: string;
    updatedPrefix: string;
    needsVerificationBadge: string;
    directFlight: string;
    stopsSuffix: string;
    estimatedTotalWith20kgLabel: string;
    roundTripReturnPrefix: string;
    oneWayLabel: string;
    alertWhenCheaper: string;
    viewDetailsAndBook: string;
    roundTripTotalLabel: string;
    outboundLegPrefix: string;
    returnLegPrefix: string;
    outboundDetailsCta: string;
    returnDetailsCta: string;
    loadingAriaLabel: string;
    daysWithFaresSuffix: string;
    weekdayHeaders: string[];
    monthNames: string[];
    cellAriaDatePrefix: string;
    cellAriaLowestFare: string;
    cellAriaUpdated: string;
    cellAriaNoData: string;
    needsVerificationTitle: string;
    matrixTitle: string;
    matrixSubtitlePrefix: string;
    matrixSubtitleAnd: string;
    matrixSubtitleSuffix: string;
    validCombosSuffix: string;
    matrixDepartureCol: string;
    matrixDurationSuffix: string;
    matrixOutboundFromPrefix: string;
    matrixCellAriaDepart: string;
    matrixCellAriaReturn: string;
    matrixCellAriaTotal: string;
    matrixCellAriaUpdated: string;
    matrixCellAriaNoPair: string;
    matrixReturnShortPrefix: string;
    emptyTitlePrefix: string;
    emptyBody: string;
    emptyCtaPrefix: string;
    airportLabels: Record<string, string>;
  };
  travelCalendar: {
    heroBadge: string;
    title: string;
    subtitle: string;
    freshnessRule: string;
    showingPrefix: string;
    showingSuffix: string;
    staleFilteredPrefix: string;
    staleFilteredSuffix: string;
    filtersAriaLabel: string;
    originLabel: string;
    originAriaLabel: string;
    allOriginsOption: string;
    maxBudgetLabel: string;
    maxBudgetAriaLabel: string;
    budgetOptions: {
      unlimited: string;
      under2m: string;
      under3_5m: string;
      under5m: string;
      under10m: string;
    };
    include20kgLabel: string;
    onlyConfidentLabel: string;
    confidenceHigh: string;
    confidenceMedium: string;
    confidenceLow: string;
    freshnessUnknown: string;
    freshnessUnderOneHour: string;
    freshnessHoursPrefix: string;
    freshnessHoursSuffix: string;
    bestWindowsTitle: string;
    bestWindowsEmpty: string;
    kindHoliday: string;
    kindMonth: string;
    observationsUnit: string;
    dealStrengthPrefix: string;
    routeCalendarCtaPrefix: string;
    viewDealDetailCta: string;
    holidaysTitle: string;
    fromPricePrefix: string;
    observedFaresUnit: string;
    viewRouteCta: string;
    detailsCta: string;
    holidayEmpty: string;
    holidayLabels: Record<string, { name: string; description: string }>;
    monthsTitle: string;
    monthsEmpty: string;
    destinationsUnit: string;
    medianPrefix: string;
    lowestPrefix: string;
    directFlight: string;
    connectingFlight: string;
    samplesUnit: string;
    calendar90dCta: string;
    viewDealShortCta: string;
    monthNames: string[];
  };
  metricsDashboard: {
    heroBadge: string;
    title: string;
    subtitlePrefix: string;
    subtitleMiddle: string;
    subtitleSuffix: string;
    refreshCta: string;
    funnelSteps: Record<FunnelStepMetric["stepKey"], { label: string; description: string }>;
    funnelPrevStepPrefix: string;
    funnelTopOfFunnel: string;
    decisionAriaLabel: string;
    decisionMedianTitle: string;
    decisionMedianDesc: string;
    decisionAverageTitle: string;
    decisionAverageDesc: string;
    decisionSamplesTitle: string;
    decisionSamplesDesc: string;
    qualifiedSavingsAriaLabel: string;
    qualifiedSavingsTitle: string;
    qualifiedRateSuffix: string;
    noObservedData: string;
    qualifiedCountTitle: string;
    qualifiedCountDescPrefix: string;
    qualifiedCountDescMiddle: string;
    qualifiedCountDescSuffix: string;
    qualifiedTotalTitle: string;
    qualifiedTotalDesc: string;
    qualifiedMedianTitle: string;
    qualifiedMedianDesc: string;
    qualifiedBadgePrefix: string;
    indicativeExcludedPrefix: string;
    indicativeExcludedSuffix: string;
    dealUnit: string;
    reasonIndicativeLabel: string;
    reasonStaleLabel: string;
    reasonSuspiciousLabel: string;
    reasonLowConfidenceLabel: string;
    webVitalsAriaLabel: string;
    webVitalsTitle: string;
    webVitalStatus: Record<WebVitalStatus, string>;
    targetPrefix: string;
    samplesUnit: string;
    productionHealthAriaLabel: string;
    productionHealthTitle: string;
    healthStatus: Record<HealthStatus, string>;
    capabilityLabels: Record<CapabilityName, string>;
    routeFreshnessTitle: string;
    freshnessFreshLabel: string;
    freshnessDegradedLabel: string;
    freshnessStaleLabel: string;
    freshnessNeverAttemptedLabel: string;
    routeFreshnessEmpty: string;
    minutesAgoSuffix: string;
    noSuccessYet: string;
    b2bExportAriaLabel: string;
    b2bExportTitle: string;
    b2bSummaryPrefix: string;
    b2bRoutesUnit: string;
    b2bSamplesUnit: string;
    b2bDownloadJson: string;
    b2bDownloadCsv: string;
    topRoutesTitle: string;
    topRoutesEmptyPrefix: string;
    topRoutesEmptyLink: string;
    eventsUnit: string;
    recentEventsTitle: string;
    recentEventsEmpty: string;
  };
  tet2027: {
    heroBadge: string;
    title: string;
    subtitlePrefix: string;
    subtitleStrong: string;
    subtitleSuffix: string;
    tabOutboundHome: string;
    tabReturnWork: string;
    loadErrorTitle: string;
    loadErrorBody: string;
    retryCta: string;
    peakWindowLabel: string;
    priorityScanBadge: string;
    lowestBaseFareLabel: string;
    totalWith20kgLabel: string;
    updatedPrefix: string;
    updatedSuffix: string;
    emptyFallbackPrefix: string;
    emptyFallbackSuffix: string;
    viewCalendarCta: string;
    alertButtonPrefix: string;
    detailsCta: string;
  };
  alertAction: {
    missingTokenError: string;
    confirmSuccess: string;
    unsubscribeSuccess: string;
    genericError: string;
    loadingTitle: string;
    successTitle: string;
    errorTitle: string;
    loadingMessage: string;
    backHomeCta: string;
  };
  notFound: {
    code: string;
    title: string;
    description: string;
    backHomeCta: string;
  };
  preferencesPanel: {
    title: string;
    subtitleSignedIn: string;
    subtitleGuest: string;
    homeAirportLabel: string;
    homeAirports: {
      HAN: string;
      SGN: string;
      DAD: string;
      HPH: string;
    };
    budgetLabel: string;
    budgetCapPrefix: string;
    budgetReferenceSuffix: string;
    currencyLabel: string;
    currencyNotePrefix: string;
    maxStopsLabel: string;
    maxStopsOptions: {
      "0": string;
      "1": string;
      "2": string;
    };
    favoriteRegionsLabel: string;
    regions: {
      domestic: string;
      asia: string;
      europe: string;
      oceania: string;
      americas: string;
      middle_east: string;
      africa: string;
    };
    allowSelfTransferTitle: string;
    allowSelfTransferDescription: string;
    savingButton: string;
    saveButton: string;
    statusSavedSynced: string;
    statusSavedLocalSyncFailed: string;
    statusSavedGuest: string;
  };
  dataRightsPanel: {
    title: string;
    signInPrompt: string;
    exportButton: string;
    exportSuccess: string;
    exportError: string;
    deleteWarningPrefix: string;
    deleteWarningSuffix: string;
    deleteConfirmationAriaLabel: string;
    deleteButton: string;
    deleteSuccess: string;
    deleteError: string;
  };
  planTiersSummary: {
    sectionAriaLabel: string;
    title: string;
    subtitlePrefix: string;
    subtitleMiddle: string;
    alertLimitUnit: string;
    activeWatchCountPrefix: string;
    commissionBiasPrefix: string;
    commissionBiasSuffix: string;
    retainsCoreBadge: string;
    watchLimitLabel: string;
    unlimitedWatchAlerts: string;
    limitedWatchAlertsPrefix: string;
    capabilityColumn: string;
    coreBadge: string;
    capabilityEnabledLabel: string;
    capabilityDisabledLabel: string;
    tierDescriptions: Record<PlanTier, string>;
    capabilities: Record<PlanCapability, string>;
  };
}

export const LOCALE_DICTIONARIES: Record<Locale, LocaleDictionary> = {
  vi: {
    nav: {
      ariaLabel: "Điều hướng chính",
      brandAriaLabel: "Farely — Trang chủ",
      findFlights: "Tìm chuyến bay",
      calendar90d: "Lịch giá 90 ngày",
      travelCalendar: "Lịch du lịch",
      exploreCheap: "Đi đâu rẻ",
      tripAdvisor: "Cố vấn hành trình",
      tet2027: "Tết 2027",
      deals: "Cơ hội vé rẻ",
      watchAlerts: "Cảnh báo giá",
      createAlert: "Tạo cảnh báo",
      exploreAriaLabel: "Khám phá điểm đến",
      accountAriaLabel: "Tài khoản cá nhân",
      openMenu: "Mở menu",
      closeMenu: "Đóng menu",
      authAction: "Đăng nhập / Đăng ký",
      languageToggleAriaLabel: "Chuyển ngôn ngữ sang tiếng Anh",
      languageLabelVi: "VI",
      languageLabelEn: "EN",
      currencySelectorAriaLabel: "Chọn đơn vị tiền tệ hiển thị",
      currencyLabels: {
        VND: "VND — Việt Nam Đồng",
        USD: "USD — Đô la Mỹ",
        SGD: "SGD — Đô la Singapore",
        THB: "THB — Baht Thái",
        JPY: "JPY — Yên Nhật",
        KRW: "KRW — Won Hàn Quốc",
      },
      skipToContent: "Bỏ qua điều hướng",
    },
    bottomNav: {
      ariaLabel: "Điều hướng chính di động",
      search: "Tìm giá",
      deals: "Cơ hội",
      watch: "Theo dõi",
      saved: "Đã lưu",
    },
    footer: {
      tagline:
        "Hệ thống quan sát và đối chiếu cước hàng không độc lập. Hỗ trợ người dùng nhận diện mức giá đáng chú ý dựa trên bằng chứng dữ liệu thực nghiệm.",
      links: {
        deals: "Cơ hội",
        calendar90d: "Lịch giá 90 ngày",
        exploreCheap: "Đi đâu rẻ",
        travelCalendar: "Lịch du lịch",
        tet2027: "Tết 2027",
        search: "Tìm kiếm",
        advisor: "Cố vấn hành trình",
        watch: "Theo dõi",
        saved: "Đã lưu",
        metrics: "Số đo chuyển đổi",
        privacy: "Quyền riêng tư",
        terms: "Điều khoản",
        support: "Hỗ trợ",
      },
      copyright: "© 2026 Farely, Inc. Mọi quyền được bảo lưu.",
      freshnessDisclosure:
        "Mức giá hiển thị là dữ liệu quan sát tại thời điểm ghi nhận. Giá thực tế trên hãng bay hoặc đại lý có thể thay đổi bất kỳ lúc nào trước khi hoàn tất đặt vé.",
      affiliateDisclosure:
        "Công bố liên kết đối tác (affiliate): Farely có thể nhận hoa hồng từ đối tác khi bạn hoàn tất đặt vé qua một số liên kết được gắn nhãn, không làm tăng giá vé của bạn và không ảnh hưởng đến thứ hạng cơ hội giá.",
      currencyDisclosure:
        "Đơn vị tiền tệ gốc là VND. Giá quy đổi sang ngoại tệ chỉ mang tính tham chiếu theo tỷ giá công bố gần nhất.",
    },
    freshness: {
      recent: "Cập nhật gần đây",
      underOneHour: "Cập nhật dưới 1 giờ trước",
      hoursAgoPrefix: "Cập nhật",
      hoursAgoSuffix: "giờ trước",
      staleWarning: "Dữ liệu có thể đã cũ, cần kiểm tra lại trước khi đặt vé.",
    },
    confidence: {
      high: "Độ tin cậy cao",
      medium: "Độ tin cậy trung bình",
      low: "Độ tin cậy thấp",
    },
    disclosures: {
      affiliateBadge: "Liên kết đối tác",
      affiliateSummary:
        "Farely có thể nhận hoa hồng từ đối tác khi bạn hoàn tất đặt vé qua liên kết được gắn nhãn.",
      currencyReferencePrefix: "tham chiếu",
      currencyDisclaimer:
        "Giá quy đổi chỉ mang tính tham chiếu; thanh toán thực tế theo đơn vị tiền tệ của hãng bay hoặc đại lý.",
    },
    home: {
      heroBadge: "Hệ thống giám sát & đối chiếu giá vé độc lập",
      heroTitleLead: "Biết mức giá nào",
      heroTitleHighlight: "thực sự đáng chú ý.",
      heroSubtitle:
        "Farely không bán vé và không nhận tiền hoa hồng để đẩy giá. Hệ thống liên tục quét và đối chiếu mức giá quan sát với chuỗi giá lịch sử 30–90 ngày trước khi bạn quyết định mua.",
      ctaDeals: "Xem sổ cơ hội hôm nay",
      ctaCalendar90d: "Lịch giá 90 ngày",
      ctaTravelCalendar: "Lịch du lịch",
      ctaTripAdvisor: "Cố vấn ngân sách",
      ctaTet2027: "Vé Tết 2027",
      ctaCreateAlert: "Tạo cảnh báo giá",
      originLabel: "Điểm đi",
      destinationLabel: "Điểm đến",
      destinationPlaceholder: "Lọc mã sân bay hoặc thành phố",
      departDateLabel: "Ngày đi từ",
      returnDateLabel: "Đến ngày",
      searchSubmitAriaLabel: "Lọc vé máy bay đã quan sát",
      categories: {
        all: "Tất cả tuyến",
        domestic: "Nội địa VN",
        asia: "Đông Nam Á",
        eastAsia: "Đông Bắc Á",
        direct: "Bay thẳng",
        deepDiscount: "Giảm ≥ 30%",
      },
      detailedFilters: "Bộ lọc chi tiết",
      feedTitleQualified: "Cơ hội vé giảm sâu đã xác thực lịch sử",
      feedTitleLowest: "Giá thấp nhất đang theo dõi",
      feedSubtitleQualifiedPrefix: "Đã xác thực",
      feedSubtitleQualifiedSuffix:
        "hành trình thấp hơn trung vị lịch sử (≥ 8 ngày quét độc lập, tin cậy từ TB trở lên).",
      feedSubtitleLowest:
        "Chưa có tuyến nào tích lũy đủ ≥ 8 ngày lịch sử để gọi là deal giảm giá. Dưới đây là mức giá thấp nhất vừa ghi nhận trong 48 giờ qua.",
      staleBannerTitle: "Dữ liệu hiện có đã quá 6 giờ",
      staleBannerHoursPrefix: "cập nhật",
      staleBannerHoursSuffix: "giờ trước",
      staleBannerBody:
        "Các vé quá 48 giờ đã được loại bỏ; vui lòng kiểm tra lại giá trực tiếp khi đặt vé.",
      emptyTitle: "Giá thấp nhất đang theo dõi — hiện chưa có bản ghi tươi trong 48 giờ qua",
      emptyBody:
        "Hệ thống không hiển thị vé cũ quá 48 giờ hoặc phần trăm giảm giá chưa đủ 8 ngày lịch sử. Hãy tạo cảnh báo để nhận thông báo ngay khi tuyến bạn chọn giảm dưới mức mong muốn.",
      emptyCta: "Tạo cảnh báo cho tuyến của bạn",
      promoValidUntilPrefix: "Hiệu lực đến",
      promoMinFarePrefix: "Giá vé tối thiểu",
      promoNoMinFare: "Không yêu cầu giá tối thiểu",
      promoMoreSuffix: "ưu đãi khác",
      promoSourcePrefix: "Nguồn:",
      principlesTitle: "3 nguyên tắc đánh giá giá vé tại Farely",
      principlesSubtitle:
        "Hệ thống trả lời minh bạch: Giá này có đáng chú ý không, bằng chứng gồm những gì và nên làm gì tiếp theo.",
      principle1Title: "Dữ liệu minh bạch, độc lập",
      principle1Body:
        "Chỉ công bố phần trăm giảm giá khi tích lũy đủ tối thiểu 8 ngày quét lịch sử và độ tin cậy từ trung bình trở lên.",
      principle2Title: "Làm rõ chi phí ẩn",
      principle2Body:
        "Công cụ bóc tách hành lý ký gửi, phụ phí chọn chỗ và rủi ro tự nối chuyến (self-transfer) trước khi bạn thanh toán.",
      principle3Title: "Thông báo khi có giá thật",
      principle3Body:
        "Cài đặt theo dõi tuyến bay bạn quan tâm và chỉ nhận thông báo khi giá vé chạm ngưỡng thực tế đã kiểm chứng.",
    },
    dealCard: {
      confidenceHigh: "Tin cậy: Cao",
      confidenceMedium: "Tin cậy: TB",
      confidenceLow: "Tin cậy: Thấp",
      watchAriaLabel: "Theo dõi",
      removeBookmarkAriaLabel: "Bỏ lưu cơ hội",
      saveBookmarkAriaLabel: "Lưu cơ hội",
      cardAriaPrefix: "Chi tiết chuyến bay",
      cardAriaTo: "đến",
      imageAltFrom: "chuyến bay từ",
      internationalFallback: "Quốc tế",
      needsVerification: "Cần kiểm chứng giá",
      nonstop: "Bay thẳng",
      stopSingular: "điểm dừng",
      stopPlural: "điểm dừng",
      roundTripPassenger: "Khứ hồi · 1 người lớn",
      oneWayPassenger: "Một chiều · 1 người lớn",
      departPrefix: "Khởi hành",
      savedPriceLabel: "Giá lúc lưu",
      priceChangeLabel: "Biến động",
      priceUnchanged: "Không đổi",
      awaitingRescan: "Đang chờ quét mới",
      insufficientHistory: "Chưa đủ lịch sử giá",
      detailsCta: "Chi tiết →",
    },
    dealsPage: {
      title: "Cơ hội giá vé đã ghi nhận",
      subtitleLoading: "Đang đối chiếu mức giá quan sát từ các chu kỳ quét 48 giờ gần nhất…",
      subtitleEmpty: "Tất cả các tuyến bay đang theo dõi hiện giữ mức giá thông thường.",
      subtitleQualifiedPrefix: "Đang theo dõi",
      subtitleQualifiedMiddle: "hành trình tươi trong 48 giờ qua (",
      subtitleQualifiedSuffix: "hành trình đủ lịch sử xác nhận giảm giá).",
      subtitleLowestPrefix: "Giá thấp nhất đang theo dõi trên",
      subtitleLowestSuffix: "hành trình trong 48 giờ qua (đang tích lũy đủ ≥ 8 ngày lịch sử).",
      createAlert: "Tạo cảnh báo giá",
      filtersButton: "Bộ lọc",
      originLabel: "Điểm khởi hành",
      allOrigins: "Tất cả điểm đi",
      monthLabel: "Thời gian bay",
      allMonths: "Tất cả các tháng",
      monthOptionPrefix: "Tháng",
      budgetLabel: "Ngân sách tối đa",
      allBudgets: "Tất cả ngân sách",
      budgetUnderPrefix: "Dưới",
      stopsLabel: "Số điểm dừng",
      directOnlyActive: "✓ Chỉ bay thẳng (0 dừng)",
      allStops: "Tất cả điểm dừng",
      sortLabel: "Sắp xếp",
      sortOptions: {
        score: "Đề xuất tốt nhất (điểm × tin cậy)",
        personalized: "Phù hợp với bạn (cá nhân hóa)",
        discount: "Mức giảm nhiều nhất",
        price_asc: "Giá thấp đến cao",
        date_near: "Bay sớm nhất",
      },
      staleBannerTitle: "Dữ liệu quan sát đã quá 6 giờ",
      staleBannerAgePrefix: "lần quét gần nhất cách đây",
      staleBannerAgeSuffix: "giờ",
      staleBannerBody:
        "Các vé quá 48 giờ đã được ẩn khỏi danh sách mặc định; vui lòng kiểm tra lại giá trực tiếp trước khi đặt.",
      monitoringBannerTitle: "Giá thấp nhất đang theo dõi:",
      monitoringBannerBody:
        "Các tuyến dưới đây chưa đủ ≥ 8 ngày quét độc lập hoặc chưa thấp hơn trung vị lịch sử nên không gắn nhãn deal giảm giá.",
      monitoringBannerCta: "Nhận cảnh báo khi giá giảm →",
      showingPrefix: "Hiển thị",
      showingOf: "trên tổng số",
      showingSuffix: "hành trình",
      personalizedNote: "· Xếp hạng theo ưu tiên cá nhân (điểm bay, ngân sách, khu vực)",
      pageLabel: "Trang",
      loadingText: "Đang nạp dữ liệu quan sát…",
      emptyTitle: "Giá thấp nhất đang theo dõi",
      emptyBody:
        "Hiện chưa có bản ghi giá đạt chuẩn trong 48 giờ qua cho bộ lọc này. Hãy tạo cảnh báo giá để nhận email hoặc Telegram ngay khi xuất hiện mức giá thấp như bạn mong muốn.",
      promoValidUntilPrefix: "Hiệu lực đến",
      promoMinFarePrefix: "Giá vé tối thiểu",
      promoNoMinFare: "Không yêu cầu giá tối thiểu",
      promoMoreSuffix: "ưu đãi khác",
      prevPageAriaLabel: "Trang trước",
      nextPageAriaLabel: "Trang tiếp",
      baggageToggleLabel: "Tính thêm hành lý ký gửi 20kg",
      baggageToggleActive: "Đang cộng phí ký gửi 20kg",
      baggageTariffNote:
        "Biểu phí tĩnh tham chiếu (cập nhật 2026-12-03): Vietnam Airlines gồm sẵn 23kg Phổ thông Tiêu chuẩn/Tiết kiệm (0đ); Vietjet Air, AirAsia, Scoot cộng phí 20kg theo chặng. Hãng chưa có biểu phí tĩnh được đánh dấu chưa xác minh, không mặc định 0đ.",
      baggageIncludedLabel: "Đã gồm ký gửi (0đ theo biểu phí hãng)",
      baggageFeePrefix: "+20kg ký gửi:",
      baggageEstimatedPrefix: "Ước tính +20kg:",
      baggageUnknownLabel: "Phí ký gửi 20kg chưa xác minh (không mặc định 0đ — kiểm tra khi đặt vé)",
      baggageTotalPrefix: "Tổng gồm 20kg:",
      baggageSourcePrefix: "Nguồn:",
      baggageUpdatedPrefix: "Cập nhật:",
      tripMatrixTitle: "Ma trận ngày đi × thời lượng (3–7 ngày)",
      tripMatrixSubtitlePrefix: "Tổng giá khứ hồi quan sát cho cặp",
      tripMatrixSubtitleAnd: "và chiều về",
      tripMatrixCombosSuffix: "tổ hợp hợp lệ",
      tripMatrixCheapestPrefix: "Rẻ nhất:",
      tripMatrixDepartureCol: "Ngày đi",
      tripMatrixDurationSuffix: "ngày",
      tripMatrixOutboundFromPrefix: "Đi từ",
      tripMatrixReturnPrefix: "Về",
      tripMatrixDaysUnit: "ngày",
      tripMatrixAriaDepart: "Khởi hành",
      tripMatrixAriaReturn: "về",
      tripMatrixAriaTotal: "tổng",
      tripMatrixAriaUpdated: "cập nhật",
      tripMatrixAriaNoPair: "chưa có cặp khứ hồi",
      tripMatrixNeedsVerificationTitle: "Cần xác minh lại trước khi đặt",
      tripMatrixSelectedTitle: "Chi tiết tổ hợp đã chọn",
      tripMatrixOutboundLegLabel: "Chiều đi",
      tripMatrixReturnLegLabel: "Chiều về",
      tripMatrixApplyDatesButton: "Áp dụng ngày này",
      loadErrorTitle: "Không thể tải danh sách cơ hội giá vé lúc này",
      loadErrorBody:
        "Kết nối tới nguồn dữ liệu giá quan sát hoặc bộ nhớ dự phòng tạm thời bị gián đoạn. Vui lòng thử lại sau giây lát.",
      retryCta: "Thử lại",
    },
    searchPage: {
      allDestinations: "Tất cả điểm đến",
      bkkMetroLabel: "Bangkok - Tất cả sân bay (BKK, DMK)",
      tyoMetroLabel: "Tokyo - Tất cả sân bay (NRT, HND)",
      badgeLiveAndHistory: "Tìm kiếm trực tiếp & đối chiếu lịch sử",
      badgeObservedOnly: "Bộ lọc trên dữ liệu giá đã quan sát (48 giờ gần nhất)",
      title: "Tìm kiếm cơ hội vé",
      subtitlePrefix: "Lọc các mức giá quan sát thực tế (",
      subtitleSuffix: ") theo điểm khởi hành, khoảng ngày và ngân sách.",
      createAlert: "Tạo cảnh báo giá",
      originLabel: "Điểm khởi hành",
      destinationLabel: "Điểm đến (tuỳ chọn)",
      destinationPlaceholder: "Lọc mã sân bay (BKK, DXB, LHR) hoặc tên thành phố",
      departRangeLabel: "Khoảng ngày khởi hành",
      departFromAriaLabel: "Ngày khởi hành từ",
      departToAriaLabel: "Ngày khởi hành đến",
      budgetLabel: "Ngân sách tối đa",
      stopsLabel: "Số điểm dừng tối đa",
      stopsOptions: {
        direct: "0 (Bay thẳng)",
        oneStop: "1 điểm dừng",
        twoPlusStops: "2+ điểm dừng",
      },
      durationLabel: "Thời lượng bay tối đa",
      durationOptions: {
        unlimited: "Không giới hạn",
        hours3: "3 giờ (180 phút)",
        hours5: "5 giờ (300 phút)",
        hours8: "8 giờ (480 phút)",
        hours12: "12 giờ (720 phút)",
      },
      scanningButton: "Đang quét trực tiếp...",
      directSearchButton: "Tìm trực tiếp",
      resultsCountSuffix: "Deal Khớp",
      summaryOriginPrefix: "Khởi hành:",
      summaryBudgetPrefix: "Ngân sách ≤",
      providerUnavailableNotice: "Đang hiển thị dữ liệu quan sát gần nhất từ bộ nhớ đệm.",
      emptyTitle: "Giá thấp nhất đang theo dõi — chưa có hành trình khớp điều kiện lọc hiện tại",
      emptyBody:
        "Thử mở rộng mức ngân sách, khoảng ngày khởi hành hoặc cài đặt cảnh báo để nhận thông báo khi tuyến này giảm giá.",
      emptyCtaPrefix: "Tạo cảnh báo cho tuyến",
      selfTransferTitle: "Gợi ý ghép chặng tự nối chuyến (Self-transfer ≥ 120 phút)",
      selfTransferSubtitle:
        "Các tổ hợp tách vé từ những chặng bay đã quan sát với thời gian nối chuyến tối thiểu 120 phút. Hãng bay không tự động bảo vệ chặng kế tiếp.",
      selfTransferCountSuffix: "tổ hợp",
      riskLevels: {
        low: "Rủi ro thấp",
        medium: "Rủi ro trung bình",
        high: "Rủi ro cao",
      },
      connectionPrefix: "Nối chuyến",
      minutesSuffix: "phút",
      totalDurationPrefix: "Tổng thời gian bay",
      separateTicketPrefix: "Tách vé (Self-transfer):",
      airportChangeBadge: "Phải đổi sân bay",
      visaTransitBadge: "Cần kiểm tra visa transit",
      confirmationCheckboxLabel:
        "Tôi hiểu đây là hành trình tách vé tự nối chuyến và tự chịu trách nhiệm nếu trễ chặng kế tiếp.",
      baggageToggleLabel: "Tính thêm hành lý ký gửi 20kg",
      baggageToggleActive: "Đang cộng phí ký gửi 20kg",
      baggageTariffNote:
        "Biểu phí tĩnh tham chiếu (cập nhật 2026-12-03): Vietnam Airlines gồm sẵn 23kg Phổ thông Tiêu chuẩn/Tiết kiệm (0đ); Vietjet Air, AirAsia, Scoot cộng phí 20kg theo chặng. Hãng chưa có biểu phí tĩnh được đánh dấu chưa xác minh, không mặc định 0đ.",
      baggageIncludedLabel: "Đã gồm ký gửi (0đ theo biểu phí hãng)",
      baggageFeePrefix: "+20kg ký gửi:",
      baggageEstimatedPrefix: "Ước tính +20kg:",
      baggageUnknownLabel: "Phí ký gửi 20kg chưa xác minh (không mặc định 0đ — kiểm tra khi đặt vé)",
      baggageTotalPrefix: "Tổng gồm 20kg:",
      baggageSourcePrefix: "Nguồn:",
      baggageUpdatedPrefix: "Cập nhật:",
      tripMatrixTitle: "Ma trận ngày đi × thời lượng (3–7 ngày)",
      tripMatrixSubtitlePrefix: "Tổng giá khứ hồi quan sát cho cặp",
      tripMatrixSubtitleAnd: "và chiều về",
      tripMatrixCombosSuffix: "tổ hợp hợp lệ",
      tripMatrixCheapestPrefix: "Rẻ nhất:",
      tripMatrixDepartureCol: "Ngày đi",
      tripMatrixDurationSuffix: "ngày",
      tripMatrixOutboundFromPrefix: "Đi từ",
      tripMatrixReturnPrefix: "Về",
      tripMatrixDaysUnit: "ngày",
      tripMatrixAriaDepart: "Khởi hành",
      tripMatrixAriaReturn: "về",
      tripMatrixAriaTotal: "tổng",
      tripMatrixAriaUpdated: "cập nhật",
      tripMatrixAriaNoPair: "chưa có cặp khứ hồi",
      tripMatrixNeedsVerificationTitle: "Cần xác minh lại trước khi đặt",
      tripMatrixSelectedTitle: "Chi tiết tổ hợp đã chọn",
      tripMatrixOutboundLegLabel: "Chiều đi",
      tripMatrixReturnLegLabel: "Chiều về",
      tripMatrixApplyDatesButton: "Áp dụng ngày này",
      promoValidUntilPrefix: "Hiệu lực đến",
      promoMinFarePrefix: "Giá vé tối thiểu",
      promoNoMinFare: "Không yêu cầu giá tối thiểu",
      promoMoreSuffix: "ưu đãi khác",
      promoSourcePrefix: "Nguồn:",
      promoDisclaimer:
        "Ưu đãi hãng bay và thẻ ngân hàng chỉ mang tính tham khảo theo điều kiện nhà cung cấp, không làm thay đổi Deal Score hay thứ tự xếp hạng giá vé quan sát.",
      userPromoTitle: "Tính thử ưu đãi thẻ / mã giảm giá của bạn",
      userPromoAssumptionBadge: "Ước tính bạn tự nhập",
      userPromoLabelField: "Tên thẻ / mã (tùy chọn)",
      userPromoLabelPlaceholder: "VD: Techcombank / VNPAY100",
      userPromoKindField: "Loại giảm",
      userPromoKindFixed: "Cố định (VND)",
      userPromoKindPercent: "Phần trăm (%)",
      userPromoAmountField: "Mức giảm",
      userPromoAmountPlaceholderFixed: "VD: 200000",
      userPromoAmountPlaceholderPercent: "VD: 10",
      userPromoMaxField: "Giảm tối đa (VND)",
      userPromoMinFareField: "Giá vé tối thiểu (VND)",
      userPromoClearButton: "Xóa ưu đãi",
      userPromoDefaultProvider: "Ưu đãi thẻ / mã bạn tự nhập",
      userPromoPostFarePrefix: "Giá vé sau ưu đãi (ước tính):",
      userPromoAdjustedWith20kgPrefix: "Tổng gồm 20kg sau ưu đãi (ước tính):",
      userPromoAdjustedTrueCostPrefix: "Tổng thực tế sau ưu đãi (ước tính):",
      userPromoNotMatchedLabel:
        "Ưu đãi bạn tự nhập chưa áp dụng được cho mức giá hoặc điều kiện vé này.",
      userPromoMinFareUnmatchedLabel:
        "Giá vé quan sát chưa đạt mức tối thiểu của ưu đãi bạn nhập.",
      userPromoInvalidPrefix: "Thông tin ưu đãi chưa hợp lệ:",
      userPromoInvalidGeneric:
        "Vui lòng nhập mức giảm dương hợp lệ (tối đa 100% nếu giảm theo phần trăm) và trần/giá tối thiểu hợp lệ.",
      userPromoDisclosure:
        "Ước tính do bạn tự nhập (user_entered), không phải ưu đãi xác thực từ danh mục đối tác. Deal Score, thứ tự xếp hạng và giá vé quan sát gốc được giữ nguyên.",
    },
    explorePage: {
      heroBadge: "Khám phá theo ngân sách thực tế",
      heroTitlePrefix: "Đi đâu rẻ từ",
      heroOriginAll: "Việt Nam",
      heroWindowAll: "trong 90 ngày tới?",
      heroWindowMonthPrefix: "trong tháng",
      heroSubtitle:
        "Chọn sân bay xuất phát, tháng bay và ngân sách tối đa để xếp hạng tất cả điểm đến theo mức giá thấp nhất đã quan sát (tươi ≤ 48h).",
      originLabel: "Điểm đi",
      originGroupVietnam: "Việt Nam",
      originGroupRegional: "Châu Á - Thái Bình Dương (Hub khu vực)",
      originGroupGlobal: "Hub đường dài toàn cầu",
      originLabels: {
        HAN: "Hà Nội (HAN)",
        SGN: "TP. Hồ Chí Minh (SGN)",
        DAD: "Đà Nẵng (DAD)",
        HPH: "Hải Phòng (HPH)",
        CXR: "Nha Trang (CXR)",
        PQC: "Phú Quốc (PQC)",
        ALL: "Mọi sân bay xuất phát",
      },
      monthLabel: "Tháng khởi hành",
      allMonthsOption: "90 ngày tới (mọi tháng)",
      monthOptionPrefix: "Tháng",
      budgetLabel: "Ngân sách tối đa / khách",
      budgetOptions: {
        unlimited: "Không giới hạn ngân sách",
        under2m: "Dưới 2.000.000₫",
        under3_5m: "Dưới 3.500.000₫",
        under5m: "Dưới 5.000.000₫",
        under10m: "Dưới 10.000.000₫",
      },
      queryLabel: "Lọc nhanh tên điểm đến",
      queryPlaceholder: "VD: Đà Nẵng, Bangkok...",
      regionalHubsLabel: "Hub khu vực Châu Á - Thái Bình Dương:",
      globalHubsLabel: "Hub đường dài toàn cầu:",
      referenceCurrencyLabel: "Tiền tệ tham chiếu:",
      referenceConversionPrefix: "Quy đổi tham chiếu",
      fixedRateLabel: "Tỷ giá cố định:",
      updatedLabel: "Cập nhật:",
      include20kgLabel:
        "Xếp hạng theo Tổng chi phí thật (cộng sẵn 20kg ký gửi cho Vietjet/AirAsia/Scoot)",
      foundCountPrefix: "Tìm thấy",
      foundCountSuffix: "điểm đến phù hợp",
      matrixTitle: "Điểm đến rẻ nhất theo sân bay & tháng",
      matrixSubtitle:
        "Chọn nhanh một ô để lọc theo sân bay xuất phát và tháng khởi hành tương ứng.",
      matrixIncludes20kg: "Đã cộng 20kg ký gửi",
      matrixOriginHeader: "Điểm đi",
      emptyTitle: "Chưa có điểm đến nào khớp bộ lọc hiện tại",
      emptyBody:
        "Thử nới mức ngân sách, chọn “Mọi sân bay xuất phát” hoặc xem lịch giá 90 ngày trên các tuyến phổ biến.",
      emptyClearButton: "Xoá bộ lọc",
      emptyRouteCalendarLink: "Xem lịch giá HAN → SGN",
      cheapestRankSuffix: "rẻ nhất",
      directAvailableBadge: "Có bay thẳng",
      departFromPrefix: "Khởi hành từ",
      departDatePrefix: "Ngày",
      optionsSuffix: "lựa chọn",
      visaStatus: {
        DOMESTIC: "Nội địa · Không cần visa",
        VISA_EXEMPT: "Miễn visa",
        VISA_EXEMPT_DAYS_PREFIX: "Miễn visa (≤",
        VISA_EXEMPT_DAYS_SUFFIX: "ngày)",
        EVISA_OR_CONDITIONAL: "E-visa / Có điều kiện",
        VISA_REQUIRED: "Cần xin visa",
        UNKNOWN: "Chưa có thông tin visa",
      },
      visaFilterLabel: "Thị thực (hộ chiếu VN):",
      visaFilterOptions: {
        ALL: "Tất cả điểm đến",
        DOMESTIC_OR_VISA_FREE: "Nội địa hoặc miễn visa",
        EVISA_INCLUDED: "Bao gồm E-visa",
      },
      destinationCostAssumedLabel: "Chi phí điểm đến (giả định):",
      destinationCostUnknownLabel: "Chi phí điểm đến:",
      destinationCostUnknownValue: "Chưa có dữ liệu tham chiếu",
      destinationCostPerNightSuffix: "/đêm",
      destinationCostNightsLabel: "đêm",
      totalWith20kgPrefix: "Tổng kèm 20kg ký gửi từ",
      lowestFarePrefix: "Giá vé thấp nhất từ",
      referenceTag: "tham chiếu",
      baseFareLabel: "Vé gốc",
      hoursAgoSuffix: "h trước",
      calendar90dCta: "Lịch 90 ngày",
      viewCheapestCta: "Xem vé rẻ nhất →",
      loadErrorTitle: "Không thể tải danh sách điểm đến giá rẻ lúc này",
      loadErrorBody:
        "Kết nối tới nguồn dữ liệu giá quan sát hoặc bộ nhớ dự phòng tạm thời bị gián đoạn. Vui lòng thử lại sau giây lát.",
      retryCta: "Thử lại",
    },
    watchPage: {
      title: "Tuyến bay bạn đang quan sát",
      subtitle:
        "Hợp đồng giám sát định kỳ. Farely đối chiếu mỗi chu kỳ quét dữ liệu với mục tiêu của bạn và chỉ thông báo khi có biến động giá thực tế.",
      totalRoutesLabel: "Tổng số tuyến:",
      createWatchCta: "Tạo theo dõi mới",
      consentPrefix: "Tôi xác nhận mình từ ",
      consentMiddle:
        " tuổi trở lên, đồng ý để Farely xử lý thông tin theo dõi giá và chấp thuận ",
      consentAnd: " cùng ",
      privacyPolicyLink: "Chính sách quyền riêng tư",
      termsOfServiceLink: "Điều khoản sử dụng",
      loadingText: "Đang tải sổ theo dõi…",
      emptyTitle: "Chưa có tuyến bay nào trong sổ theo dõi",
      emptyBody:
        "Khi xem một cơ hội trên Farely, bấm [Theo dõi] để nhận cảnh báo khi giá chạm mục tiêu mong muốn.",
      emptyCta: "Khám phá cơ hội hôm nay",
      deleteConfirm: "Bạn có chắc muốn ngừng theo dõi tuyến bay này?",
      statusDegraded: "MONITORING DEGRADED",
      badgeTargetMet: "ĐẠT MỤC TIÊU",
      badgeAboveTarget: "CAO HƠN MỤC TIÊU",
      badgeNoRecentData: "CHƯA CÓ DỮ LIỆU MỚI",
      lastCheckedPending: "Đang chờ lượt kiểm tra đầu tiên",
      lastCheckedJustNow: "Vừa xong",
      minutesAgoSuffix: "phút trước",
      hoursAgoSuffix: "giờ trước",
      daysAgoSuffix: "ngày trước",
      datePrefix: "Ngày:",
      dateToSeparator: "đến",
      anyDates: "Mọi ngày bay",
      maxStopsPrefix: "· Tối đa",
      maxStopsSuffix: "điểm dừng",
      alertEmailPrefix: "· Báo về",
      resumeTitle: "Tiếp tục theo dõi",
      pauseTitle: "Tạm dừng",
      resumeLabel: "Tiếp tục",
      pauseLabel: "Tạm dừng",
      viewMatchedTitle: "Xem chi tiết vé khớp nhất",
      viewMatchedLabel: "Xem vé khớp",
      viewDealsTitle: "Xem các cơ hội hiện có",
      viewDealsLabel: "Xem vé",
      deleteLabel: "Xóa theo dõi",
      targetLabel: "Mục tiêu",
      anyPriceDrop: "Mọi giá giảm tốt",
      lowestObservedLabel: "Giá thấp nhất ghi nhận",
      awaitingScan: "Đang chờ quét",
      cheaperThanTargetPrefix: "Rẻ hơn mục tiêu",
      exactTarget: "Đúng bằng mục tiêu (0₫)",
      aboveTargetPrefix: "Cao hơn mục tiêu +",
      lastCheckedLabel: "Lần kiểm tra gần nhất",
      statusLabel: "Tình trạng",
      statusMatched: "Đã có chuyến khớp giá",
      statusNoNewScan: "Chưa có đợt quét mới",
      statusActive: "Đang giám sát chủ động",
      baggageToggleLabel: "Tính thêm hành lý ký gửi 20kg",
      baggageToggleActive: "Đang đối chiếu mục tiêu gồm 20kg ký gửi",
      baggageTariffNote:
        "Đang cộng phí hành lý ký gửi 20kg theo biểu phí hãng để đối chiếu mục tiêu thực tế; cần kiểm tra lại phí cuối cùng trên trang đặt vé.",
      lowestObservedWithBaggageLabel: "Giá thực gồm 20kg ký gửi",
      baggageFeeIncludedPrefix: "Đã gồm phí 20kg:",
      baggageIncludedZeroLabel: "Đã gồm ký gửi (0₫)",
      quotaStatusPrefix: "Cảnh báo đang hoạt động (gói Free):",
      quotaLimitNoticeTitle: "Đã đạt giới hạn 5 tuyến theo dõi đang hoạt động của gói Free",
      quotaLimitNoticeBody:
        "Bạn đang có tối đa số tuyến theo dõi hoạt động cho phép trên gói Free. Hãy tạm dừng hoặc xóa bớt tuyến hiện có để tạo tuyến mới, hoặc xem bảng so sánh gói Free và Premium bên dưới.",
    },
    savedPage: {
      title: "Cơ hội đã lưu",
      subtitle:
        "Ghi nhớ mức giá theo thời gian và đối chiếu biến động với lần quét 48 giờ gần nhất.",
      itineraryCountSuffix: "hành trình",
      loadingText: "Đang nạp dữ liệu lưu trữ…",
      emptyBody: "Chưa có cơ hội nào được lưu vào danh sách theo dõi.",
      emptyCta: "Khám phá cơ hội hôm nay",
      airlineUpdating: "Đang cập nhật hãng",
      expiresFromSaved: "Cập nhật từ bản lưu",
      savedInsightReason: "Hành trình đã lưu để theo dõi biến động giá.",
      savedInsightTag: "Đã lưu",
      savedInsightRiskDetails: "Kiểm tra lại giá mới nhất trước khi đặt.",
      savedInsightNote: "Theo dõi thêm biến động giá.",
      tripPlansAriaLabel: "Kế hoạch hành trình đã lưu",
      tripPlansTitle: "Kế hoạch hành trình đã lưu",
      tripPlansSubtitle:
        "Xem lại các cấu hình ngân sách đã lưu từ Cố vấn hành trình hoặc quay lại để tinh chỉnh thêm.",
      tripPlansCountSuffix: "kế hoạch",
      openAdvisorCta: "Mở Cố vấn",
      tripPlansEmptyBody: "Chưa có kế hoạch ngân sách nào được lưu từ Cố vấn hành trình.",
      tripPlansEmptyCta: "Lập kế hoạch trên Cố vấn",
      departFromPrefix: "Khởi hành từ",
      budgetPrefix: "Ngân sách:",
      daysUnit: "ngày",
      travelersUnit: "khách",
      savedOnPrefix: "Lưu ngày",
      continueInAdvisor: "Tiếp tục trên Cố vấn",
      copyButton: "Sao chép",
      copiedButton: "Đã sao chép",
      downloadMdButton: "Tải .md",
      downloadJsonButton: "Tải JSON",
      deleteButton: "Xóa",
      copyAriaPrefix: "Sao chép tóm tắt kế hoạch",
      downloadMdAriaPrefix: "Tải xuống tóm tắt văn bản kế hoạch",
      downloadJsonAriaPrefix: "Tải xuống JSON kế hoạch",
      deleteAriaPrefix: "Xóa kế hoạch",
      exportDisclaimer:
        "Bản sao chép và tệp tải xuống chỉ mang tính tham khảo (non-live), không phải báo giá trực tiếp hay giữ chỗ.",
      clipboardUnavailablePrefix: "Không thể truy cập clipboard cho kế hoạch",
      clipboardUnavailableSuffix: "Vui lòng dùng nút Tải .md hoặc Tải JSON.",
      copiedNoticePrefix: "Đã sao chép tóm tắt kế hoạch",
      copiedNoticeSuffix: "(dữ liệu tham khảo non-live).",
      copyFailedPrefix: "Sao chép không thành công cho kế hoạch",
      copyFailedSuffix: "Vui lòng thử tải xuống .md hoặc .json.",
      downloadedNoticePrefix: "Đã tải xuống",
      comparisonAriaLabel: "So sánh chi phí thực tế các cơ hội đã lưu",
      comparisonTitle: "So sánh chi phí thực & đánh đổi",
      comparisonSubtitlePrefix:
        "Đối chiếu giá vé, tổng chi phí thực tế, thời gian bay, điểm dừng và rủi ro giữa",
      comparisonSubtitleSuffix: "hành trình đã lưu.",
      dominatedCountSuffix: "phương án kém tối ưu",
      colItinerary: "Hành trình",
      colTicketPrice: "Giá vé",
      colRealTotal: "Tổng chi phí thực",
      colDuration: "Thời gian bay",
      colStops: "Điểm dừng",
      colRisk: "Rủi ro",
      colRefundPolicy: "Hoàn / đổi vé",
      colTradeoff: "Đánh đổi (so với rẻ nhất)",
      lowestTotalCostBadge: "Tổng chi phí thấp nhất",
      dominatedBadge: "Kém tối ưu",
      nonstopLabel: "Bay thẳng",
      stopsSuffix: "điểm dừng",
      unknownLabel: "Chưa rõ",
      unknownRefundPolicy: "Chưa rõ chính sách",
      cheapestReferenceNote: "Phương án tham chiếu chi phí thấp nhất.",
      durationMinutesUnit: "phút",
      riskLow: "Thấp",
      riskMedium: "Trung bình",
      riskHigh: "Cao",
      tripBudgetTitle: "Ước tính tổng ngân sách chuyến đi",
      nightsUnit: "đêm",
      tripBudgetSubtitle:
        "Ghép giá vé quan sát thực tế với chi phí tham chiếu tại điểm đến (lưu trú, ăn uống/di chuyển, visa, bảo hiểm & dự phòng).",
      nightsSelectorLabel: "Số đêm:",
      customNightsSrOnly: "Nhập số đêm tùy chỉnh",
      customNightsAriaLabel: "Số đêm lưu trú",
      lowestBudgetBadge: "Ngân sách dự kiến thấp nhất",
      partialEstimatePrefix: "Ước tính một phần (",
      partialEstimateSuffix: "mục Chưa rõ)",
      totalEstimatedBudgetPrefix: "Tổng ngân sách ước tính",
      insufficientData: "Chưa đủ dữ liệu",
      epistemicObserved: "Vé quan sát",
      epistemicUserAdjusted: "Tự điều chỉnh",
      epistemicUnknown: "Chưa rõ",
      epistemicAssumed: "Giả định tham chiếu",
      epistemicFooterPrefix: "Giá vé máy bay là dữ liệu quan sát thực tế (",
      epistemicFooterMiddle1:
        "); các khoản lưu trú, ăn uống/di chuyển, visa, bảo hiểm và dự phòng là mức giả định tham chiếu (",
      epistemicFooterMiddle2: "). Mọi hạng mục chưa có dữ liệu được giữ nguyên nhãn ",
      epistemicFooterSuffix: " (“Chưa rõ”), không tự động quy về 0₫.",
      budgetCategoryLabels: {
        flight: "Vé máy bay quan sát",
        lodging: "Lưu trú (khách sạn)",
        daily_living: "Ăn uống & di chuyển nội địa",
        visa_entry: "Visa / phí nhập cảnh",
        insurance: "Bảo hiểm du lịch",
        contingency: "Dự phòng phát sinh",
      },
    },
    authAndLegal: {
      auth: {
        title: "Tài khoản Farely",
        subtitle: "Đồng bộ danh sách theo dõi (Watch) và cơ hội đã lưu (Saved) an toàn trên các thiết bị.",
        signedInEmailLabel: "Đang đăng nhập với email:",
        fallbackUserLabel: "Tài khoản người dùng",
        manageWatchLink: "Quản lý theo dõi",
        savedDealsLink: "Cơ hội đã lưu",
        signOutButton: "Đăng xuất",
        signedOutMessage: "Đã đăng xuất.",
        newPasswordLabel: "Mật khẩu mới",
        newPasswordPlaceholderPrefix: "Ít nhất",
        newPasswordPlaceholderSuffix: "ký tự",
        accountEmailLabel: "Email tài khoản",
        emailAriaLabel: "Email",
        forgotPasswordHint: "Chúng tôi sẽ gửi đường dẫn đặt lại mật khẩu đến email này.",
        emailLabel: "Email",
        passwordLabel: "Mật khẩu",
        passwordAriaLabel: "Mật khẩu",
        forgotPasswordLink: "Quên mật khẩu?",
        passwordMinLengthPrefix: "Mật khẩu yêu cầu ít nhất",
        passwordMinLengthSuffix: "ký tự.",
        consentPrefix: "Tôi xác nhận mình từ ",
        consentAgeSuffix: " tuổi trở lên, đã đọc và đồng ý với ",
        privacyPolicyLink: "Chính sách quyền riêng tư",
        consentAnd: " và ",
        termsOfServiceLink: "Điều khoản sử dụng",
        consentPeriod: ".",
        submitSignIn: "Đăng nhập",
        submitSignUp: "Tạo tài khoản",
        submitForgotPassword: "Gửi liên kết đặt lại mật khẩu",
        submitResetPassword: "Lưu mật khẩu mới",
        switchToSignUp: "Chưa có tài khoản? Đăng ký",
        switchToSignIn: "Đã có tài khoản? Đăng nhập",
        backToSignIn: "Quay lại đăng nhập",
        continueWithoutAuth: "Tiếp tục xem cơ hội mà không cần đăng nhập",
        supabaseNotConfiguredError: "Đăng nhập chưa khả dụng vì Supabase Auth chưa được cấu hình.",
        invalidEmailError: "Vui lòng nhập địa chỉ email hợp lệ.",
        resetEmailSendError: "Không thể gửi email đặt lại mật khẩu lúc này. Hãy thử lại sau.",
        resetEmailSentMessage: "Đã gửi email hướng dẫn đặt lại mật khẩu. Vui lòng kiểm tra hộp thư của bạn.",
        newPasswordTooShortPrefix: "Mật khẩu mới phải có ít nhất",
        newPasswordTooShortSuffix: "ký tự.",
        passwordUpdateError: "Không thể cập nhật mật khẩu mới. Phiên đặt lại có thể đã hết hạn.",
        passwordUpdatedMessage: "Đặt lại mật khẩu thành công! Bạn có thể sử dụng mật khẩu mới.",
        signUpConfirmEmailMessage: "Tài khoản đã tạo. Hãy kiểm tra email để xác nhận trước khi đăng nhập.",
        signInSuccessMessage: "Đăng nhập thành công.",
      },
      privacy: {
        eyebrow: "Quyền riêng tư",
        title: "Chính sách bảo mật Farely",
        updatedAt: "Cập nhật ngày 16/12/2026",
        fareDataTitle: "Dữ liệu giá vé",
        fareDataBody: "Farely lưu các quan sát giá, tuyến bay, hãng hàng không, thời điểm ghi nhận và liên kết nguồn để xác định mặt bằng giá trung vị và kiểm tra tính xác thực. Giá quan sát không phải cam kết còn chỗ của hãng bay.",
        userDataTitle: "Dữ liệu bạn cung cấp",
        userDataBody: "Khi tạo tài khoản hoặc đăng ký theo dõi giá, hệ thống xử lý địa chỉ email, tiêu chí tuyến bay, ngân sách và tuỳ chọn nhận tin. Farely không yêu cầu và không lưu trữ thông tin hộ chiếu, CCCD hay thông tin thẻ thanh toán ngân hàng.",
        usageAnalyticsTitle: "Phân tích sử dụng",
        usageAnalyticsBody: "Sản phẩm chỉ ghi nhận các tương tác ẩn danh cơ bản như xem chi tiết, lưu cơ hội, chia sẻ và tạo cảnh báo nhằm cải thiện trải nghiệm người dùng.",
        purposeSharingTitle: "Mục đích và chia sẻ",
        purposeSharingBody: "Dữ liệu chỉ được dùng để gửi thông báo giá vé mà bạn đã yêu cầu và phòng chống thư rác/lạm dụng. Farely không bán hoặc chia sẻ dữ liệu người dùng cho các bên quảng cáo thứ ba.",
        subProcessorsTitle: "Bên thứ ba xử lý dữ liệu (Sub-processors)",
        subProcessorsIntro: "Để vận hành dịch vụ, Farely sử dụng các đơn vị hạ tầng và xử lý dữ liệu phụ trợ sau:",
        subProcessors: {
          supabase: "Cơ sở dữ liệu PostgreSQL, xác thực tài khoản và hàm xử lý phía máy chủ.",
          turnstile: "Xác minh chống bot và phòng ngừa lạm dụng tại các biểu mẫu đăng ký cảnh báo.",
          resend: "Gửi email xác nhận (double opt-in) và thông báo biến động giá vé.",
          telegram: "Gửi thông báo giá vé qua Telegram Bot API khi bạn chủ động đăng ký nhận tin qua Telegram.",
          github: "Lưu trữ mã nguồn và chạy tác vụ thu thập dữ liệu, dọn dẹp định kỳ qua GitHub Actions.",
        },
        crossBorderTitle: "Lưu trữ và chuyển dữ liệu xuyên biên giới",
        crossBorderBody: "Dữ liệu của bạn có thể được lưu trữ và xử lý trên hạ tầng máy chủ đặt ngoài lãnh thổ Việt Nam (như Hoa Kỳ, Liên minh châu Âu hoặc Singapore) thông qua các nhà cung cấp nêu trên. Hệ thống áp dụng mã hoá truyền tải (HTTPS/TLS), phân quyền truy cập theo từng chủ sở hữu (Row-Level Security) và băm một chiều (SHA-256 kèm salt máy chủ) đối với địa chỉ IP/email dùng cho giới hạn tần suất yêu cầu.",
        retentionTitle: "Thời gian lưu trữ dữ liệu",
        retentionIntroPrefix: "Tác vụ dọn dẹp tự động (",
        retentionIntroSuffix: ") xoá dữ liệu theo các mốc thời gian cố định sau:",
        retentionWindows: {
          rateLimitsWindow: "2 ngày:",
          rateLimitsBefore: "Nhật ký giới hạn tần suất yêu cầu (",
          rateLimitsAfter: ", chỉ lưu mã băm).",
          flightsWindow: "7 ngày:",
          flightsBefore: "Dữ liệu quan sát chuyến bay tạm thời (",
          flightsAfter: ").",
          alertsWindow: "30 ngày:",
          alertsBefore: "Cảnh báo giá chưa xác nhận hoặc đã huỷ đăng ký (",
          alertsAfter: ").",
          eventsWindow: "90 ngày:",
          eventsBefore: "Sự kiện sử dụng sản phẩm ẩn danh (",
          eventsMiddle: ") và nhật ký quét dữ liệu (",
          eventsAfter: ").",
          deliveriesWindow: "180 ngày:",
          deliveriesBefore: "Nhật ký gửi thông báo (",
          deliveriesMiddle: ") và yêu cầu xoá tài khoản đã hoàn tất (",
          deliveriesAfter: ").",
        },
        aiDisclaimerTitle: "Miễn trừ trách nhiệm đối với giải thích AI",
        aiDisclaimerBody: "Các nội dung tóm tắt hoặc giải thích cơ hội giá do AI hỗ trợ chỉ mang tính thông tin tham khảo dựa trên dữ liệu quan sát đã ghi nhận tại thời điểm tạo; đây không phải là lời khuyên du lịch, tư vấn tài chính hay cam kết về giá vé và tình trạng còn chỗ. Khi dữ liệu chưa đủ, hệ thống sẽ hiển thị tóm tắt tất định từ số liệu thực tế.",
        dataRightsTitle: "Quyền của bạn đối với dữ liệu",
        dataRightsBody: "Bạn có thể huỷ theo dõi bất cứ lúc nào qua liên kết đính kèm trong email thông báo. Khi đăng nhập, bạn có thể tải toàn bộ dữ liệu hoặc yêu cầu xoá vĩnh viễn tài khoản bằng công cụ bên dưới.",
        contactTitle: "Kênh liên hệ",
        contactPrefix: "Mọi yêu cầu liên quan đến quyền riêng tư và dữ liệu cá nhân, vui lòng liên hệ ban quản trị qua email: ",
        contactPeriod: ".",
        termsLink: "Xem điều khoản sử dụng",
      },
      terms: {
        eyebrow: "Điều khoản dịch vụ",
        title: "Điều khoản sử dụng Farely",
        updatedAt: "Cập nhật ngày 16/12/2026",
        minAgeTitle: "Độ tuổi tối thiểu & năng lực hành vi",
        minAgeBody: "Dịch vụ Farely chỉ dành cho người dùng từ 16 tuổi trở lên (16+) và có đầy đủ năng lực hành vi dân sự theo quy định pháp luật hiện hành (hoặc có sự đồng ý hợp lệ của người đại diện theo pháp luật nếu pháp luật địa phương yêu cầu). Khi tạo tài khoản hoặc đăng ký nhận cảnh báo giá, bạn xác nhận mình đáp ứng điều kiện độ tuổi tối thiểu này.",
        scopeTitle: "Phạm vi dịch vụ",
        scopeBody: "Farely giúp khám phá, theo dõi và so sánh dữ liệu giá chuyến bay có nguồn gốc rõ ràng. Sản phẩm không phải là hãng hàng không, đại lý bán vé hay đơn vị thanh toán trực tiếp.",
        pricingTitle: "Giá và khả dụng",
        pricingBody: "Giá quan sát có thể thay đổi hoặc hết chỗ theo thời gian thực. Người dùng có trách nhiệm kiểm tra tổng giá cuối cùng, quy định hành lý và điều kiện đổi hoàn trên trang nhà cung cấp trước khi thanh toán.",
        alertsTitle: "Thông báo & theo dõi giá",
        alertsBody: "Hệ thống gửi cảnh báo theo cơ chế tốt nhất có thể (best-effort) khi phát hiện mức giá đạt tiêu chí. Cảnh báo không thay thế cho cam kết giữ chỗ của hãng bay.",
        acceptableUseTitle: "Sử dụng hợp lệ",
        acceptableUseBody: "Không tự động khai thác hoặc lạm dụng hệ thống, vượt ngưỡng giới hạn yêu cầu (rate limit), hoặc can thiệp trái phép vào dữ liệu dịch vụ.",
        thirdPartyLinksTitle: "Liên kết bên thứ ba",
        thirdPartyLinksBody: "Nhà cung cấp chịu trách nhiệm về chính sách thanh toán và điều kiện dịch vụ của họ. Farely chỉ liên kết đến các đối tác hoặc công cụ tìm kiếm đã được kiểm duyệt an toàn.",
        affiliateDisclosureTitle: "Công bố liên kết đối tác (affiliate) & nguyên tắc xếp hạng không thiên lệch",
        affiliateDisclosureBody: "Một số liên kết đặt vé hoặc chuyển hướng đối tác được gắn nhãn rõ ràng trên Farely là liên kết tiếp thị liên kết (affiliate). Farely có thể nhận hoa hồng từ đối tác khi bạn hoàn tất đặt vé qua các liên kết này; khoản hoa hồng này không làm tăng giá vé của bạn. Nguyên tắc dữ liệu trung thực: Farely áp dụng 0% thiên lệch hoa hồng trong Deal Score và thứ tự xếp hạng — hoa hồng đối tác không bao giờ ảnh hưởng đến Deal Score, mức độ tin cậy hay vị trí hiển thị cơ hội giá.",
        supportTitle: "Hỗ trợ",
        supportPrefix: "Mọi thắc mắc hoặc yêu cầu hỗ trợ xin liên hệ qua email: ",
        supportPeriod: ".",
        privacyLink: "Xem chính sách quyền riêng tư",
      },
    },
    dealDetail: {
      notFoundTitle: "Không tìm thấy cơ hội này",
      backToDeals: "Quay lại danh sách cơ hội",
      flightPrefix: "Chuyến bay",
      toConnector: "đến",
      shareAction: "Chia sẻ",
      saveAction: "Lưu",
      savedAction: "Đã lưu",
      directFlight: "Bay thẳng",
      stopsSuffix: "điểm dừng",
      roundTripAdult: "Khứ hồi · 1 người lớn",
      oneWayAdult: "Một chiều · 1 người lớn",
      calendar90d: "Lịch giá 90 ngày",
      tripAdvisorCta: "Cố vấn ngân sách",
      travelCalendarCta: "Lịch du lịch",
      heroFlightAltSuffix: "Chuyến bay",
      heroDirectBadge: "Chuyến bay thẳng",
      heroStopsSuffix: "chặng dừng",
      operatedBy: "Khai thác bởi",
      cabinEconomy: "Hạng vé Phổ thông (Economy)",
      roundTrip: "Khứ hồi",
      oneWay: "Một chiều",
      cheaperAltTitle: "Lựa chọn vé rẻ hơn cho hành trình này",
      cheaperAltLowerPrefix: "Thấp hơn",
      cheaperAltCta: "Xem ngay",
      amenitiesTitle: "Tiện ích chuyến bay",
      carryOn7kg: "Hành lý xách tay 7kg",
      durationPrefix: "Thời gian",
      instantConfirm: "Xác nhận vé tức thì",
      itineraryTitle: "Lịch trình chi tiết",
      sameDayArrival: "Hạ cánh cùng ngày",
      matchedPromosTitle: "Ưu đãi áp dụng",
      matchedPromosSubtitle:
        "Chỉ hiển thị ưu đãi còn hiệu lực, có nguồn xác thực và đáp ứng điều kiện giá vé tối thiểu.",
      estimatedSavingPrefix: "Tiết kiệm ước tính",
      validUntilPrefix: "Hiệu lực đến",
      minFarePrefix: "Giá vé tối thiểu",
      sourcePrefix: "Nguồn:",
      userPromoTitle: "Áp dụng ưu đãi thẻ ngân hàng / mã giảm giá của bạn",
      userPromoBadgeSuffix: "Bạn tự nhập",
      userPromoSubtitle:
        "Thử quy tắc giảm cố định (VND) hoặc giảm theo % có trần và giá vé tối thiểu mà không thay đổi giá vé quan sát.",
      userPromoReset: "Xóa ưu đãi",
      userPromoLabelField: "Tên thẻ / mã hãng",
      userPromoLabelPlaceholder: "VD: Thẻ VIB / Voucher",
      userPromoKindField: "Hình thức giảm",
      userPromoKindFixed: "Giảm cố định (VND)",
      userPromoKindPercent: "Giảm theo % (có trần)",
      userPromoAmountPercentField: "Mức giảm (%)",
      userPromoAmountFixedField: "Số tiền giảm (VND)",
      userPromoAmountPercentPlaceholder: "VD: 15",
      userPromoAmountFixedPlaceholder: "VD: 300000",
      userPromoCapField: "Giảm tối đa (VND)",
      userPromoCapPlaceholder: "Không giới hạn",
      userPromoMinFareField: "Giá vé tối thiểu (VND)",
      userPromoObservedFareLabel: "Giá vé quan sát gốc (giữ nguyên)",
      userPromoSavingLabel: "Giảm ước tính từ ưu đãi bạn nhập",
      userPromoAdjustedTotalLabel: "Tổng chi phí thật sau ưu đãi tự nhập",
      budgetTitlePrefix: "Dự toán tổng ngân sách chuyến đi",
      nightsLabel: "đêm",
      daysLabel: "ngày",
      budgetSubtitlePrefix:
        "Tách bạch giá vé máy bay quan sát và giả định chi phí tại",
      budgetReset: "Khôi phục tham chiếu",
      observedFlightTitle: "Giá vé máy bay quan sát",
      observedFlightBadge: "Quan sát thực tế",
      observedFlightNotePrefix: "Dữ liệu vé của chặng",
      observedFlightNoteTravelers: "khách",
      observedFlightNoteSuffix: "không bị thay đổi bởi giả định điểm đến.",
      unknownLabel: "Chưa rõ",
      nightsInputLabel: "Số đêm lưu trú (N đêm)",
      decreaseNightsAria: "Giảm số đêm",
      increaseNightsAria: "Tăng số đêm",
      travelersInputLabel: "Số hành khách",
      decreaseTravelersAria: "Giảm số khách",
      increaseTravelersAria: "Tăng số khách",
      accommodationField: "Lưu trú / đêm (VND)",
      mealsTransportField: "Ăn uống & đi lại / ngày (VND)",
      visaFeeField: "Visa / nhập cảnh / khách (VND)",
      insuranceField: "Bảo hiểm / khách (VND)",
      assumptionPlaceholder: "Chưa rõ — tự nhập",
      contingencyField: "Dự phòng phát sinh (%)",
      epistemicBadges: {
        OBSERVED_FLIGHT: "Quan sát thực tế",
        USER_ADJUSTED: "Bạn tự chỉnh",
        UNKNOWN: "Chưa rõ",
        ASSUMED_REFERENCE: "Giả định tham chiếu",
      },
      budgetCategoryLabels: {
        flight: "Vé máy bay quan sát",
        lodging: "Lưu trú (khách sạn)",
        daily_living: "Ăn uống & di chuyển nội địa",
        visa_entry: "Visa / phí nhập cảnh",
        insurance: "Bảo hiểm du lịch",
        contingency: "Dự phòng phát sinh",
      },
      budgetAssumptionNote:
        "Chi phí tại điểm đến là mức giả định tham chiếu, tách bạch hoàn toàn với giá vé máy bay quan sát.",
      budgetEpistemicDisclaimer:
        "Giá vé máy bay phản ánh dữ liệu quan sát gần nhất; các khoản lưu trú, ăn uống, visa, bảo hiểm và dự phòng là giả định tham chiếu để so sánh ngân sách.",
      summaryFlightLabel: "Vé máy bay quan sát",
      summaryDestinationPrefix: "Chi phí giả định tại điểm đến",
      summaryTotalPrefix: "Tổng ngân sách ước tính",
      insufficientData: "Chưa đủ dữ liệu",
      hotelTitlePrefix: "Ước tính lưu trú theo hạng phòng",
      roomsLabel: "phòng",
      hotelSubtitlePrefix: "Tham chiếu tại",
      hotelEpistemicBadgeText: "Giả định tham chiếu · Không phải giá trực tiếp",
      hotelSeasons: {
        flight_date: "Theo ngày bay",
        low: "Thấp điểm",
        shoulder: "Trung bình",
        peak: "Cao điểm",
      },
      hotelSeasonLabels: {
        low: "Mùa thấp điểm (-15%)",
        shoulder: "Mùa trung bình (0%)",
        peak: "Mùa cao điểm (+25%)",
      },
      hotelRoomsAssumptionPrefix: "Giả định",
      hotelRoomsAssumptionSuffix: "(tối đa 2 khách/phòng).",
      hotelTierLabels: {
        budget: "Tiết kiệm (Budget / Hostel)",
        three_star: "Khách sạn 3 sao (Cân bằng)",
        four_star: "Khách sạn 4 sao (Tiện nghi)",
        overnight_transit: "Nghỉ quá cảnh 1 đêm",
      },
      hotelTierDescriptions: {
        budget: "Phòng cơ bản hoặc hostel sạch sẽ, phù hợp tối ưu chi phí.",
        three_star: "Khách sạn 3 sao cân bằng giữa chi phí, vị trí và tiện nghi.",
        four_star: "Khách sạn 4 sao tiện nghi tốt, phù hợp chuyến đi nghỉ dưỡng hoặc gia đình.",
        overnight_transit: "Phòng nghỉ 1 đêm gần sân bay hoặc khu vực quá cảnh cho chuyến bay nối chuyến dài.",
      },
      hotelTierAssumptionLabel: "Giá tham chiếu giả định · Không phải phòng trống trực tiếp",
      hotelBalancedBadge: "Mức cân bằng",
      hotelPerNightSuffix: "/ đêm",
      hotelTransitSingleNightPrefix: "1 đêm quá cảnh:",
      hotelTotalPrefix: "Tổng",
      hotelTransitTitle: "Hướng dẫn khách sạn quá cảnh qua đêm",
      transitStatuses: {
        RECOMMENDED: "Nên dự trù khách sạn quá cảnh",
        CHECK_LAYOVER: "Kiểm tra giờ quá cảnh",
        NOT_NEEDED: "Không cần khách sạn quá cảnh",
      },
      overnightTransitReasons: {
        RECOMMENDED: "Quá cảnh dài — nên dự trù 1 đêm khách sạn quá cảnh.",
        CHECK_LAYOVER: "Chuyến bay có điểm dừng; cần kiểm tra giờ quá cảnh thực tế.",
        NOT_NEEDED: "Bay thẳng — không cần khách sạn quá cảnh qua đêm.",
      },
      overnightTransitGuidances: {
        RECOMMENDED:
          "Kiểm tra điều kiện visa quá cảnh nếu rời khu vực cách ly (airside) để nhận phòng ngoài sân bay.",
        CHECK_LAYOVER:
          "Nếu thời gian nối chuyến qua đêm hoặc >= 8 giờ, cân nhắc cộng thêm 1 đêm khách sạn quá cảnh vào tổng ngân sách.",
        NOT_NEEDED:
          "Mức giá quá cảnh chỉ mang tính tham khảo nếu bạn tự tách chặng bay nối chuyến.",
      },
      hotelTransitCostPrefix: "Chi phí 1 đêm quá cảnh tham chiếu:",
      hotelAssumptionNote:
        "Giá phòng được tính từ mức tham chiếu giả định và hệ số mùa vụ.",
      nonLiveHotelDisclosure:
        "Mức giá lưu trú là giả định tham chiếu để dự trù ngân sách, không phải tình trạng phòng trống hoặc giá đặt phòng trực tiếp.",
      visaTitle: "Quy định visa & nối chuyến (Hộ chiếu Việt Nam)",
      visaDestinationPrefix: "Điểm đến:",
      visaStatuses: {
        DOMESTIC: "Nội địa",
        VISA_EXEMPT: "Miễn thị thực",
        EVISA_OR_CONDITIONAL: "E-visa / Có điều kiện",
        VISA_REQUIRED: "Cần xin visa",
        UNKNOWN: "Chưa rõ",
      },
      visaStatusSummaries: {
        DOMESTIC: "Chặng bay nội địa Việt Nam — không yêu cầu visa.",
        VISA_EXEMPT: "Miễn thị thực ngắn ngày cho công dân Việt Nam (kiểm tra giới hạn lưu trú và hạn hộ chiếu).",
        EVISA_OR_CONDITIONAL: "Áp dụng E-visa hoặc miễn thị thực có điều kiện — kiểm tra kỹ trước khi đặt.",
        VISA_REQUIRED: "Cần xin visa trước khi khởi hành đối với hộ chiếu Việt Nam.",
        UNKNOWN: "Chưa có dữ liệu quy định visa trong bảng tham chiếu — vui lòng kiểm tra nguồn chính thức.",
      },
      visaEntryNotesByStatus: {
        DOMESTIC: "Mang theo CCCD/CMND hoặc hộ chiếu còn hiệu lực khi làm thủ tục bay nội địa.",
        VISA_EXEMPT: "Chuẩn bị vé khứ hồi/đi tiếp và xác nhận lưu trú theo quy định cửa khẩu.",
        EVISA_OR_CONDITIONAL: "Hoàn tất đơn E-visa hoặc kiểm tra điều kiện miễn visa trước ngày bay.",
        VISA_REQUIRED: "Nộp hồ sơ xin visa sớm tại Đại sứ quán/Lãnh sự quán hoặc trung tâm tiếp nhận chính thức.",
        UNKNOWN: "Kiểm tra yêu cầu nhập cảnh mới nhất từ Đại sứ quán/Lãnh sự quán hoặc IATA Timatic.",
      },
      visaMaxStayLabel: "Lưu trú tối đa:",
      visaMaxStayDaysPrefix: "Tối đa",
      visaDomesticUnlimited: "Không giới hạn (nội địa)",
      visaPassportLabel: "Hộ chiếu:",
      visaPassportValidityPrefix: "Còn hạn >=",
      monthsUnit: "tháng",
      visaFeeSuffix: "lệ phí",
      visaConnectionPrompt:
        "Kiểm tra rủi ro visa quá cảnh theo hình thức nối chuyến:",
      connectionTypes: {
        DIRECT: "Bay thẳng",
        PROTECTED_LAYOVER: "Nối chuyến cùng vé",
        SELF_TRANSFER: "Tự nối chuyến",
        SEPARATE_TICKET: "Tách vé",
      },
      transitWarningSelfTransfer:
        "Cảnh báo visa quá cảnh cho hành trình tự nối chuyến / tách vé",
      transitWarningLayover: "Lưu ý visa quá cảnh cho chặng dừng",
      transitWarningSelfTransferDetail:
        "Hành trình tự nối chuyến hoặc tách vé thường yêu cầu nhập cảnh để lấy hành lý và làm thủ tục lại; bạn có thể cần visa quá cảnh hoặc nhập cảnh tại quốc gia nối chuyến.",
      transitWarningLayoverDetail:
        "Kiểm tra quy định visa quá cảnh airside tại sân bay dừng, đặc biệt khi đổi nhà ga hoặc quá cảnh dài.",
      transitChecklistHeading: "Cần kiểm tra trước khi đặt:",
      transitChecklistItems: [
        "Xác nhận hành lý có được chuyển thẳng (checked through) hay phải làm thủ tục lại tại điểm nối chuyến.",
        "Kiểm tra điều kiện miễn visa quá cảnh airside cho hộ chiếu Việt Nam tại sân bay dừng.",
        "Đảm bảo hộ chiếu còn hạn tối thiểu (thường >= 6 tháng) và giữ bản sao vé chặng tiếp theo.",
      ],
      visaEpistemicDisclaimer:
        "Thông tin visa và lệ phí tham chiếu chỉ mang tính hướng dẫn cho hộ chiếu Việt Nam. Vui lòng xác minh quy định chính thức tại Đại sứ quán/Lãnh sự quán hoặc IATA Timatic trước khi đặt vé.",
      priceHistoryTitle: "Lịch sử biến động giá",
      priceHistorySubtitle:
        "So sánh mức giá quan sát hiện tại với đường trung vị 30 ngày gần nhất của thị trường.",
      priceHistoryEmpty:
        "Chưa ghi nhận đủ chu kỳ mẫu độc lập cho chặng bay này.",
      perPassenger: "/ khách",
      discountPrefix: "Giảm",
      routeLabel: "Hành trình",
      departDateLabel: "Ngày bay",
      affiliateBadge: "Liên kết đối tác",
      ctaAffiliate: "Kiểm tra & đặt vé đối tác",
      ctaGoogleFlights: "Kiểm tra giá trên Google Flights",
      disclosureAffiliate:
        "Liên kết đối tác: Farely có thể nhận hoa hồng từ đối tác khi bạn hoàn tất đặt vé, không làm tăng giá vé của bạn.",
      disclosureNonAffiliate:
        "Bạn sẽ không bị trừ tiền trên trang này. Farely chuyển hướng bạn tới trang đối chiếu giá đã kiểm chứng.",
      baseFareLabel: "Giá vé cơ sở",
      taxesFeesLabel: "Thuế & phụ phí sân bay",
      includedLabel: "Đã bao gồm",
      estimatedSavingLabel: "Tiết kiệm ước tính",
      totalPaymentLabel: "Tổng thanh toán",
      referenceSuffix: "(tham chiếu)",
      watchButton: "Theo dõi khi giá giảm thêm",
      evidenceHeading: "Căn cứ đánh dấu cơ hội",
      evidencePrinciple:
        'Nguyên tắc Farely: Giá vé máy bay biến động theo từng đợt mở bán của hãng hàng không. Bấm "Kiểm tra giá hiện tại" để xác minh tình trạng chỗ và giá thực tế trực tiếp với đơn vị bán trước khi tiến hành thanh toán.',
      mobileDiscountPrefix: "Tiết kiệm",
      mobileObservedFare: "Giá quan sát",
      mobileWatchAria: "Theo dõi biến động giá",
      mobileCtaAffiliate: "Kiểm tra giá chuyến này",
      mobileCtaDefault: "Kiểm tra giá",
    },
    hiddenCostAnalyzer: {
      title: "Tổng Chi Phí Thật (True Cost & Hành Lý 20kg)",
      subtitle:
        "Cộng kiện ký gửi 20kg theo bảng phí hãng để so sánh công bằng với Vietnam Airlines",
      toggle20kgPrefix: "Cộng 20kg ký gửi",
      legsRoundTrip: "khứ hồi 2 chặng",
      legsOneWay: "1 chặng",
      fairComparisonTitle: "So sánh công bằng kèm 20kg hành lý ký gửi",
      internationalRoute: "Chặng quốc tế",
      domesticRoute: "Chặng nội địa",
      totalWith20kgPrefix: "Tổng vé + 20kg",
      directionRoundTrip: "2 chiều",
      directionOneWay: "1 chiều",
      observedFareLabel: "Giá vé quan sát:",
      bag20kgPrefix: "Kiện 20kg",
      legsUnit: "chặng",
      offLabel: "tắt",
      included23kg: "Đã gồm (23kg)",
      vnCarrierLabel: "Vietnam Airlines (VN · gồm 23kg)",
      vnZero20kgBadge: "0₫ phí 20kg",
      vnReferenceFareLabel: "Giá VN đối chiếu:",
      vnReferenceFareAria: "Giá Vietnam Airlines đối chiếu",
      vnReferenceFarePlaceholder: "Nhập giá VN (₫)",
      verdictCheaperPrefix: "Sau khi cộng 20kg,",
      verdictCheaperMiddle: "vẫn rẻ hơn VN",
      verdictVnCheaperPrefix: "Sau khi cộng 20kg, Vietnam Airlines rẻ hơn",
      verdictEqual: "Tổng chi phí kèm 20kg ngang bằng Vietnam Airlines",
      tariffSourceLabel: "Nguồn biểu phí:",
      tariffUpdatedLabel: "Cập nhật bảng phí:",
      referencePerLegPrefix: "Tham chiếu 20kg/chặng",
      referencePerLegUpdatedPrefix: "cập nhật",
      vnReferenceZeroNote: "Vietnam Airlines 0₫ (Phổ thông Tiêu chuẩn 23kg).",
      knownSectionTitle: "1. Chi phí đã biết",
      knownSectionBadge: "Giá quan sát từ nguồn quét",
      observedBaseFareLabel: "Giá vé cơ bản quan sát",
      includedLabel: "Bao gồm",
      estimatedSectionTitle: "2. Có thể phát sinh",
      estimatedSectionBadge: "Dự kiến theo hãng và hạng vé",
      userEstimatePrompt: "Tự ước tính thêm theo nhu cầu:",
      userFields: {
        baggage: "Hành lý phát sinh thêm",
        seat: "Chọn chỗ",
        payment: "Phí thanh toán",
      },
      unknownSectionTitle: "3. Chưa xác định",
      unknownSectionBadge: "Cần đối chiếu tại bước thanh toán",
      feeCategories: {
        fare: "Giá vé cơ bản",
        taxes_fees: "Thuế & phụ phí sân bay",
        checked_baggage: "Hành lý ký gửi",
        carry_on: "Hành lý xách tay",
        seat_selection: "Chọn chỗ ngồi",
        payment_fee: "Phí thanh toán",
      },
      totalEstimatedLabel: "Tổng ước tính",
      totalCostLabel: "Tổng chi phí",
      totalSubnote: "Chưa bao gồm các phụ phí thanh toán chưa xác định",
      originalObservedPrefix: "Giá quan sát gốc:",
      epistemicDisclaimer:
        "Hành lý, chỗ ngồi và phí thanh toán có thể chưa được nhà cung cấp trả về. Farely không tự động coi các chi phí chưa rõ là 0₫. Luôn đối chiếu kỹ hạng vé (ví dụ Economy Lite vs Classic) và phụ phí thanh toán trước khi hoàn tất đặt vé.",
    },
    aiInsightPanel: {
      title: "Phân Tích AI",
      subtitle: "Vì sao deal này rẻ? Có nên mua không?",
      reasonTitle: "Lý do giá giảm",
      riskLevelLabel: "Mức độ rủi ro:",
      riskLabels: {
        low: "Thấp",
        medium: "Trung Bình",
        high: "Cao",
      },
      recommendationTitle: "Khuyến nghị của AI",
      recommendations: {
        buy_now: "MUA NGAY",
        wait: "ĐỢI GIÁ TỐT HƠN",
        book_alternative: "TÌM BAY KHÁC",
      },
      savingScoreLabel: "Điểm Deal (AI Score)",
      scoreMinLabel: "Không đáng",
      scoreMaxLabel: "Xuất sắc",
      expiresPrefix: "Deal hết hạn trong",
      seatsLeftPrefix: "Còn",
      seatsLeftSuffix: "ghế",
    },
    watchModal: {
      closeAriaLabel: "Đóng",
      eyebrow: "Cảnh báo đơn giản: Giá dưới ngưỡng bạn đặt",
      dateWindowPrefix: "Khung ngày:",
      oneWayBadge: "(Một chiều)",
      originLabel: "Điểm đi",
      destinationLabel: "Điểm đến",
      targetLabel: "Báo cho tôi khi giá dưới (₫):",
      targetInputAriaLabel: "Giá dưới (₫)",
      latestPricePrefix: "Gần nhất:",
      discount5: "Giảm 5%",
      discount10: "Giảm 10%",
      discount15: "Giảm 15%",
      notifyViaLabel: "Nhận thông báo qua",
      channelEmail: "Email",
      channelEmailTelegram: "Email + Telegram",
      emailPlaceholder: "traveler@example.com",
      telegramAriaLabel: "Telegram Chat ID",
      telegramPlaceholder: "Telegram Chat ID (ví dụ: 123456789)",
      advancedToggle: "Tùy chọn nâng cao (tần suất, điểm dừng)",
      frequencyLabel: "Tần suất gửi tin",
      frequencyInstant: "Khi có lượt quét khớp",
      frequencyDaily: "Tổng hợp 1 lần/ngày",
      maxStopsLabel: "Số điểm dừng tối đa",
      maxStopsAny: "Bất kỳ số điểm dừng",
      maxStopsDirect: "Bay thẳng (0 điểm dừng)",
      maxStopsOne: "Tối đa 1 điểm dừng",
      noSpamNote: "Không spam · Hủy đăng ký 1 chạm",
      submittingButton: "Đang lưu...",
      submitButton: "Bắt đầu theo dõi",
      successTitle: "Đã lưu cảnh báo giá",
      successNotifyPrefix: "Farely sẽ báo tới",
      successRoutePrefix: "ngay khi tuyến",
      successPricePrefix: "có giá ≤",
      successPriceSuffix: ".",
      validationInvalidEmail: "Vui lòng nhập địa chỉ email hợp lệ.",
      validationSameAirport: "Điểm đi và điểm đến không được trùng nhau.",
      validationInvalidTarget: "Vui lòng nhập mức giá mục tiêu hợp lệ (≥ 100.000₫).",
      validationInvalidTelegram: "Telegram Chat ID phải là dãy chữ số hợp lệ (5–20 chữ số).",
      consentPrefix: "Tôi xác nhận mình từ ",
      consentMiddle:
        " tuổi trở lên, đồng ý nhận cảnh báo giá qua email/Telegram và chấp thuận ",
      consentAnd: " cùng ",
      privacyPolicyLink: "Chính sách quyền riêng tư",
      termsOfServiceLink: "Điều khoản sử dụng",
      validationConsentRequired:
        "Vui lòng xác nhận bạn từ 16 tuổi trở lên và đồng ý với Chính sách quyền riêng tư cùng Điều khoản sử dụng trước khi đăng ký nhận cảnh báo.",
      submitErrorFallback: "Không thể tạo theo dõi lúc này. Vui lòng thử lại.",
      submitExceptionFallback: "Đã xảy ra lỗi khi tạo theo dõi.",
      airports: {
        HAN: "Hà Nội",
        SGN: "TP. Hồ Chí Minh",
        DAD: "Đà Nẵng",
        PQC: "Phú Quốc",
        CXR: "Nha Trang",
        HUI: "Huế",
        HPH: "Hải Phòng",
        BKK: "Bangkok",
        SIN: "Singapore",
        ICN: "Seoul",
        TPE: "Đài Bắc",
        KUL: "Kuala Lumpur",
        NRT: "Tokyo",
        HKG: "Hồng Kông",
      },
    },
    tripAdvisor: {
      title: "Cố Vấn Hành Trình",
      subtitle:
        "Tách bạch giá vé máy bay quan sát thực tế và giả định chi phí tại điểm đến theo từng hạng mục, giúp bạn đối chiếu ngân sách minh bạch.",
      originLabel: "Điểm khởi hành",
      originAriaLabel: "Điểm khởi hành",
      budgetLabel: "Ngân sách (VND)",
      budgetAriaLabel: "Ngân sách",
      daysLabel: "Số ngày",
      daysAriaLabel: "Số ngày",
      travelersLabel: "Số khách",
      travelersAriaLabel: "Số khách",
      seasonLabel: "Mùa lưu trú tham chiếu (điều chỉnh giá phòng giả định)",
      seasonAriaLabel: "Mùa lưu trú tham chiếu",
      seasonOptions: {
        auto: "Tự động theo tháng khởi hành",
        low: "Mùa thấp điểm (-15%)",
        shoulder: "Mùa trung bình (0%)",
        peak: "Mùa cao điểm (+25%)",
      },
      hotelTierLabel: "Hạng phòng khách sạn",
      hotelTierAriaLabel: "Hạng phòng khách sạn",
      hotelTierOptions: {
        budget: "Tiết kiệm (Budget / Hostel)",
        three_star: "Tiêu chuẩn 3 sao (Khuyến nghị)",
        four_star: "Tiện nghi 4 sao",
      },
      submitCta: "Tìm hành trình phù hợp",
      savePlanCta: "Lưu kế hoạch",
      savePlanInvalidError:
        "Vui lòng nhập điểm khởi hành (2–10 ký tự chữ/số), ngân sách (> 0), số ngày (1–30) và số khách (1–20) hợp lệ để lưu.",
      savePlanSuccessPrefix: "Đã lưu kế hoạch",
      loadPlanSuccessPrefix: "Đã tải lại kế hoạch",
      daysUnit: "ngày",
      nightsUnit: "đêm",
      travelersUnit: "khách",
      roomsUnit: "phòng",
      monthsUnit: "tháng",
      savedPlansAriaLabel: "Kế hoạch đã lưu",
      savedPlansTitle: "Kế hoạch đã lưu",
      savedPlansEmpty:
        'Chưa có kế hoạch nào được lưu. Nhấn "Lưu kế hoạch" để lưu lại bộ lọc ngân sách hiện tại.',
      loadPlanCta: "Tải lại",
      loadPlanAriaPrefix: "Tải kế hoạch",
      removePlanCta: "Xóa",
      removePlanAriaPrefix: "Xóa kế hoạch",
      loadingText: "Đang tải dữ liệu hành trình…",
      loadErrorText: "Không thể tải dữ liệu deal hiện tại. Vui lòng thử lại sau.",
      emptyPrefix: "Chưa có deal còn hiệu lực từ",
      emptyDefaultOrigin: "điểm khởi hành này",
      emptyMiddle: "nằm trong ngân sách",
      emptySuffix: "Hãy thử tăng ngân sách hoặc chọn sân bay khác.",
      nonLiveHotelDisclosure:
        "Giá lưu trú dưới đây là mức giả định tham chiếu để lập ngân sách, không phải tồn phòng trống hay giá đặt phòng trực tiếp theo thời gian thực.",
      partialEstimateWarning:
        'Ước tính một phần: một số hạng mục tại điểm đến chưa có dữ liệu tham chiếu nên được giữ ở trạng thái "Chưa rõ" (không ép về 0 đ).',
      observedFlightLabel: "Vé quan sát",
      destinationCostLabel: "Chi phí điểm đến",
      estimatedTotalLabel: "Tổng ước tính",
      breakdownTitle: "Chi tiết từng hạng mục",
      unknownAmountLabel: "Chưa rõ",
      epistemicBadges: {
        OBSERVED_FLIGHT: "Dữ liệu vé quan sát",
        ASSUMED_REFERENCE: "Giả định tham chiếu",
        USER_ADJUSTED: "Người dùng chỉnh",
        UNKNOWN: "Chưa rõ",
      },
      budgetCategoryLabels: {
        flight: "Vé máy bay quan sát",
        lodging: "Lưu trú (khách sạn)",
        daily_living: "Ăn uống & di chuyển nội địa",
        visa_entry: "Visa / phí nhập cảnh",
        insurance: "Bảo hiểm du lịch",
        contingency: "Dự phòng phát sinh",
      },
      hotelSectionTitle: "Hạng lưu trú tham chiếu",
      hotelAssumedBadge: "Giả định · Không phải tồn phòng trực tiếp",
      hotelSeasonLabels: {
        low: "Mùa thấp điểm (-15%)",
        shoulder: "Mùa trung bình (0%)",
        peak: "Mùa cao điểm (+25%)",
      },
      hotelTierLabels: {
        budget: "Tiết kiệm",
        three_star: "3 sao",
        four_star: "4 sao",
        overnight_transit: "Quá cảnh qua đêm",
      },
      hotelPerNightSuffix: "/đêm/phòng",
      hotelTransitSingleNightPrefix: "1 đêm quá cảnh:",
      hotelTotalPrefix: "Tổng",
      overnightTransitPrefix: "Quá cảnh qua đêm:",
      overnightTransitNeededReason: "Hành trình có chặng dừng có thể cần nghỉ qua đêm.",
      overnightTransitNeededGuidance:
        "Cân nhắc dự phòng 1 đêm khách sạn gần sân bay hoặc kiểm tra điều kiện quá cảnh trước khi đặt vé.",
      overnightTransitNotNeededReason: "Chuyến bay thẳng hoặc không phát sinh nhu cầu lưu trú quá cảnh.",
      overnightTransitNotNeededGuidance:
        "Không cần cộng thêm đêm khách sạn quá cảnh vào ngân sách cơ bản.",
      visaSectionTitle: "Visa & nhập cảnh",
      visaStatusLabels: {
        DOMESTIC: "Bay nội địa (không cần visa)",
        VISA_EXEMPT: "Miễn thị thực ngắn ngày",
        EVISA_OR_CONDITIONAL: "E-visa / Miễn có điều kiện",
        VISA_REQUIRED: "Cần xin visa trước",
        UNKNOWN: "Chưa rõ quy định",
      },
      visaUnknownFee: "Chưa rõ lệ phí",
      visaMaxStayLabel: "Thời hạn lưu trú:",
      visaMaxStayDaysPrefix: "Tối đa",
      visaDomesticUnlimited: "Không giới hạn (nội địa)",
      visaPassportLabel: "Hộ chiếu:",
      visaPassportValidityPrefix: "Còn hạn ≥",
      transitWarningSelfTransfer: "Cảnh báo visa quá cảnh (tự nối chuyến / tách vé)",
      transitWarningLayover: "Lưu ý visa quá cảnh (chặng dừng)",
      visaDisclaimerPrefix:
        "Quy định visa và phí tham chiếu chỉ mang tính định hướng cho công dân Việt Nam.",
      visaDisclaimerSuffix:
        "Vui lòng kiểm tra thông tin chính thức tại Đại sứ quán/Lãnh sự quán hoặc IATA Timatic trước khi đặt vé.",
      budgetAssumptionNote:
        "Chi phí điểm đến là mức giả định tham chiếu theo điểm đến, tách bạch khỏi giá vé máy bay quan sát.",
      hotelAssumptionNote:
        "Đơn giá phòng được tính theo mức tham chiếu giả định và hệ số mùa vụ.",
      epistemicDisclaimerNote:
        "Giá vé máy bay là dữ liệu quan sát gần nhất; các hạng mục tại điểm đến là giả định tham chiếu để đối chiếu ngân sách.",
      budgetRemainingLabel: "Còn lại:",
      viewDealCta: "Xem deal và bằng chứng",
      shareExportHint: "Tóm tắt tham khảo (non-live):",
      copySummaryCta: "Sao chép tóm tắt",
      copiedSummaryCta: "Đã sao chép",
      downloadMdCta: "Tải .md",
      downloadJsonCta: "Tải JSON",
      copySummaryAriaPrefix: "Sao chép tóm tắt hành trình",
      downloadMdAriaPrefix: "Tải xuống Markdown hành trình",
      downloadJsonAriaPrefix: "Tải xuống JSON hành trình",
      clipboardUnavailablePrefix: "Không thể truy cập clipboard cho hành trình",
      clipboardUnavailableSuffix: "Vui lòng dùng nút Tải .md hoặc Tải JSON.",
      copiedNoticePrefix: "Đã sao chép tóm tắt hành trình",
      copiedNoticeSuffix: "(dữ liệu tham khảo non-live).",
      copyFailedPrefix: "Sao chép không thành công cho hành trình",
      copyFailedSuffix: "Vui lòng thử tải xuống .md hoặc .json.",
      downloadedNoticePrefix: "Đã tải xuống",
    },
    routeCalendar: {
      heroBadge: "Lịch giá rẻ 90 ngày đã quan sát (tươi ≤ 48h)",
      titlePrefix: "Lịch giá vé",
      subtitle:
        "Mỗi ô hiển thị mức giá thấp nhất đã ghi nhận và tuổi dữ liệu. Chỉ hiển thị dữ liệu quét trong 48 giờ gần nhất.",
      originAriaLabel: "Sân bay đi",
      destinationAriaLabel: "Sân bay đến",
      fromPrefix: "Từ:",
      toPrefix: "Đến:",
      directOnly: "Chỉ bay thẳng",
      createAlertCta: "Tạo cảnh báo tuyến này",
      popularRoutesLabel: "Tuyến phổ biến:",
      viewModeAriaLabel: "Chế độ xem lịch giá",
      viewHeatmap: "Lịch 90 ngày",
      viewMatrix: "Ma trận 3–7 ngày",
      lowestPrice90dLabel: "Giá thấp nhất 90 ngày tới",
      awaitingScan: "Đang chờ lượt quét mới",
      departDatePrefix: "Khởi hành ngày",
      medianObservedLabel: "Trung vị các ngày đã quan sát",
      observedDaysSuffix: "ngày có dữ liệu tươi ≤ 48h",
      cheapestComboLabel: "Tổ hợp khứ hồi rẻ nhất (3–7 ngày)",
      departShort: "Đi",
      returnShort: "Về",
      daysUnit: "ngày",
      medianComboLabel: "Trung vị khứ hồi 3–7 ngày",
      freshCombosSuffix: "tổ hợp tươi ≤ 48h",
      heatmapScaleTitle: "Thang màu heatmap",
      tierCheapest: "Thấp nhất",
      tierLow: "Giá tốt (≤P25)",
      tierTypical: "Trung bình",
      tierHigh: "Cao (>P75)",
      selectedDatePrefix: "Ngày chọn:",
      updatedPrefix: "Cập nhật",
      needsVerificationBadge: "Cần kiểm chứng giá",
      directFlight: "Bay thẳng",
      stopsSuffix: "điểm dừng",
      estimatedTotalWith20kgLabel: "Tổng ước tính kèm 20kg ký gửi:",
      roundTripReturnPrefix: "Khứ hồi về",
      oneWayLabel: "Một chiều",
      alertWhenCheaper: "Báo khi rẻ hơn",
      viewDetailsAndBook: "Xem chi tiết & đặt vé",
      roundTripTotalLabel: "Tổng khứ hồi:",
      outboundLegPrefix: "Chiều đi",
      returnLegPrefix: "Chiều về",
      outboundDetailsCta: "Chi tiết chiều đi",
      returnDetailsCta: "Chi tiết chiều về",
      loadingAriaLabel: "Đang tải lịch giá tuyến bay...",
      daysWithFaresSuffix: "ngày có giá",
      weekdayHeaders: ["T2", "T3", "T4", "T5", "T6", "T7", "CN"],
      monthNames: [
        "Tháng 1",
        "Tháng 2",
        "Tháng 3",
        "Tháng 4",
        "Tháng 5",
        "Tháng 6",
        "Tháng 7",
        "Tháng 8",
        "Tháng 9",
        "Tháng 10",
        "Tháng 11",
        "Tháng 12",
      ],
      cellAriaDatePrefix: "Ngày",
      cellAriaLowestFare: "giá thấp nhất",
      cellAriaUpdated: "cập nhật",
      cellAriaNoData: "chưa có dữ liệu quét",
      needsVerificationTitle: "Cần kiểm chứng",
      matrixTitle: "Ma trận ngày đi × thời lượng chuyến (3–7 ngày)",
      matrixSubtitlePrefix: "Ghép giá chiều đi",
      matrixSubtitleAnd: "và chiều về",
      matrixSubtitleSuffix: "tươi ≤ 48h. Độ tươi ô tính theo chặng cũ nhất.",
      validCombosSuffix: "tổ hợp hợp lệ",
      matrixDepartureCol: "Ngày đi",
      matrixDurationSuffix: "ngày",
      matrixOutboundFromPrefix: "Đi từ",
      matrixCellAriaDepart: "Đi",
      matrixCellAriaReturn: "về",
      matrixCellAriaTotal: "tổng",
      matrixCellAriaUpdated: "cập nhật",
      matrixCellAriaNoPair: "chưa có cặp giá tươi",
      matrixReturnShortPrefix: "Về",
      emptyTitlePrefix: "Chưa có giá tươi ≤ 48h cho tuyến",
      emptyBody:
        "Farely ẩn các quan sát cũ hơn 48 giờ để không báo giá sai sự thật. Bạn có thể tạo cảnh báo “Giá dưới X ₫” để nhận thông báo ngay khi đợt quét tiếp theo ghi nhận mức giá tốt.",
      emptyCtaPrefix: "Đặt cảnh báo giá cho",
      airportLabels: {
        HAN: "HAN — Hà Nội",
        SGN: "SGN — TP. Hồ Chí Minh",
        DAD: "DAD — Đà Nẵng",
        PQC: "PQC — Phú Quốc",
        CXR: "CXR — Nha Trang",
        HUI: "HUI — Huế",
        HPH: "HPH — Hải Phòng",
        BKK: "BKK — Bangkok",
        HKT: "HKT — Phuket",
        SIN: "SIN — Singapore",
        ICN: "ICN — Seoul",
        PUS: "PUS — Busan",
        TPE: "TPE — Đài Bắc",
        KUL: "KUL — Kuala Lumpur",
        NRT: "NRT — Tokyo",
        HND: "HND — Tokyo (Haneda)",
        KIX: "KIX — Osaka",
        HKG: "HKG — Hồng Kông",
        DXB: "DXB — Dubai",
        DOH: "DOH — Doha",
        LHR: "LHR — London",
        CDG: "CDG — Paris",
        FRA: "FRA — Frankfurt",
        AMS: "AMS — Amsterdam",
        SYD: "SYD — Sydney",
        MEL: "MEL — Melbourne",
        LAX: "LAX — Los Angeles",
        SFO: "SFO — San Francisco",
      },
    },
    travelCalendar: {
      heroBadge: "Lịch du lịch & Mùa lễ Việt Nam",
      title: "Lịch săn vé theo tháng & dịp lễ Việt Nam",
      subtitle:
        "Tổng hợp dữ liệu giá vé quan sát còn hiệu lực (tối đa 48 giờ) theo điểm xuất phát, điểm đến, từng tháng và các kỳ nghỉ lễ lớn tại Việt Nam. Độ mạnh của deal và độ tin cậy dữ liệu được tách bạch rõ ràng.",
      freshnessRule: "Loại bỏ dữ liệu quá hạn (>48h) và giá không hợp lệ",
      showingPrefix: "Đang hiển thị",
      showingSuffix: "quan sát hợp lệ",
      staleFilteredPrefix: "Đã lọc",
      staleFilteredSuffix: "giá quá hạn",
      filtersAriaLabel: "Bộ lọc lịch du lịch",
      originLabel: "Điểm xuất phát",
      originAriaLabel: "Điểm xuất phát",
      allOriginsOption: "Mọi sân bay xuất phát",
      maxBudgetLabel: "Ngân sách tối đa",
      maxBudgetAriaLabel: "Ngân sách tối đa",
      budgetOptions: {
        unlimited: "Không giới hạn ngân sách",
        under2m: "Dưới 2.000.000₫",
        under3_5m: "Dưới 3.500.000₫",
        under5m: "Dưới 5.000.000₫",
        under10m: "Dưới 10.000.000₫",
      },
      include20kgLabel: "Gồm 20kg ký gửi",
      onlyConfidentLabel: "Lọc độ tin cậy ≥ 50",
      confidenceHigh: "Độ tin cậy cao",
      confidenceMedium: "Độ tin cậy trung bình",
      confidenceLow: "Ít mẫu / Cần xác minh",
      freshnessUnknown: "Chưa rõ độ mới",
      freshnessUnderOneHour: "Mới cập nhật (<1h)",
      freshnessHoursPrefix: "Quan sát",
      freshnessHoursSuffix: "h trước",
      bestWindowsTitle: "Cửa sổ giá tốt nhất (Xếp hạng theo giá trị & độ tin cậy)",
      bestWindowsEmpty:
        "Không có quan sát còn hạn phù hợp với bộ lọc hiện tại. Hãy thử mở rộng ngân sách hoặc chọn mọi sân bay xuất phát.",
      kindHoliday: "Dịp lễ",
      kindMonth: "Theo tháng",
      observationsUnit: "quan sát",
      dealStrengthPrefix: "Điểm cơ hội:",
      routeCalendarCtaPrefix: "Lịch giá",
      viewDealDetailCta: "Xem chi tiết deal",
      holidaysTitle: "Các kỳ nghỉ lễ Việt Nam",
      fromPricePrefix: "Từ",
      observedFaresUnit: "giá quan sát",
      viewRouteCta: "Xem chặng",
      detailsCta: "Chi tiết",
      holidayEmpty:
        "Chưa có dữ liệu quan sát còn hạn (≤48h) cho kỳ nghỉ này theo bộ lọc hiện tại.",
      holidayLabels: {
        "giang-sinh-2026": {
          name: "Giáng Sinh & Cuối năm 2026",
          description: "Kỳ nghỉ cuối tuần Giáng Sinh 2026.",
        },
        "tet-duong-lich-2027": {
          name: "Tết Dương Lịch 2027",
          description: "Kỳ nghỉ lễ đầu năm mới 2027.",
        },
        "tet-nguyen-dan-2027": {
          name: "Tết Nguyên Đán Đinh Mùi 2027",
          description: "Cao điểm Tết Âm lịch Đinh Mùi (Mùng 1 Tết: 06/02/2027).",
        },
        "gio-to-hung-vuong-2027": {
          name: "Giỗ Tổ Hùng Vương 2027",
          description: "Kỳ nghỉ Giỗ Tổ Hùng Vương (10/3 Âm lịch).",
        },
        "thong-nhat-lao-dong-2027": {
          name: "Lễ 30/4 – 01/05/2027",
          description: "Kỳ nghỉ Ngày Giải phóng miền Nam & Quốc tế Lao động.",
        },
        "he-2027": {
          name: "Cao điểm Du lịch Hè 2027",
          description: "Mùa du lịch hè gia đình và nghỉ phép dài ngày.",
        },
        "quoc-khanh-2027": {
          name: "Lễ Quốc Khánh 02/09/2027",
          description: "Kỳ nghỉ lễ Quốc Khánh 02/09.",
        },
      },
      monthsTitle: "Tổng hợp theo tháng khởi hành",
      monthsEmpty: "Chưa có dữ liệu tháng phù hợp bộ lọc.",
      destinationsUnit: "điểm đến",
      medianPrefix: "Trung vị",
      lowestPrefix: "Thấp nhất",
      directFlight: "Có bay thẳng",
      connectingFlight: "Có nối chuyến",
      samplesUnit: "mẫu",
      calendar90dCta: "Lịch 90 ngày",
      viewDealShortCta: "Xem deal",
      monthNames: [
        "Tháng 1",
        "Tháng 2",
        "Tháng 3",
        "Tháng 4",
        "Tháng 5",
        "Tháng 6",
        "Tháng 7",
        "Tháng 8",
        "Tháng 9",
        "Tháng 10",
        "Tháng 11",
        "Tháng 12",
      ],
    },
    metricsDashboard: {
      heroBadge: "Funnel chuyển đổi sản phẩm (1 trang)",
      title: "Đo lường hành trình: Tìm → Xem → Đặt vé → Tạo cảnh báo",
      subtitlePrefix: "Dữ liệu sự kiện ẩn danh qua",
      subtitleMiddle: "(không lưu email, IP thô hay PII). Tổng sự kiện ghi nhận trên phiên thiết bị:",
      subtitleSuffix: ".",
      refreshCta: "Làm mới số liệu",
      funnelSteps: {
        search: {
          label: "1. Tìm & lọc chuyến bay",
          description: "Lượt tìm tuyến, lọc ngày/ngân sách trên Search, Lịch giá & Khám phá",
        },
        view: {
          label: "2. Xem chi tiết vé",
          description: "Lượt mở trang chi tiết chuyến bay & bóc tách tổng chi phí thật",
        },
        booking_click: {
          label: "3. Bấm đặt vé / đối chiếu giá",
          description: "Lượt bấm sang đối tác đặt vé hoặc Google Flights",
        },
        alert_create: {
          label: "4. Tạo cảnh báo giá",
          description: "Lượt đặt cảnh báo 'Giá dưới X ₫' qua Email / Telegram",
        },
      },
      funnelPrevStepPrefix: "Bước trước:",
      funnelTopOfFunnel: "Đỉnh phễu",
      decisionAriaLabel: "Thời gian ra quyết định",
      decisionMedianTitle: "Trung vị thời gian quyết định",
      decisionMedianDesc:
        "Khoảng thời gian trung vị từ lúc xem chi tiết đến khi bấm đặt vé hoặc đối chiếu giá.",
      decisionAverageTitle: "Trung bình thời gian quyết định",
      decisionAverageDesc:
        "Giá trị trung bình trên các phiên ghép cặp hợp lệ (đã loại bỏ ngoại lệ).",
      decisionSamplesTitle: "Số mẫu ghép cặp hợp lệ",
      decisionSamplesDesc:
        "Tổng số cặp sự kiện xem → bấm đặt/đối chiếu được ghép theo mã cơ hội ẩn danh.",
      qualifiedSavingsAriaLabel: "Cơ hội tiết kiệm đạt chuẩn",
      qualifiedSavingsTitle: "Cơ hội tiết kiệm đạt chuẩn (Qualified Savings Opportunity)",
      qualifiedRateSuffix: "đạt chuẩn",
      noObservedData: "Chưa có dữ liệu quan sát",
      qualifiedCountTitle: "Deal đạt chuẩn (Live verified)",
      qualifiedCountDescPrefix: "Chỉ tính nguồn",
      qualifiedCountDescMiddle: "/",
      qualifiedCountDescSuffix: "còn hạn tươi, độ tin cậy ≥ 60% và baseline hợp lệ.",
      qualifiedTotalTitle: "Tổng tiết kiệm đạt chuẩn (VND)",
      qualifiedTotalDesc:
        "Tổng mức tiết kiệm so với baseline của các deal đạt chuẩn (tách biệt hoàn toàn khỏi deal tham khảo).",
      qualifiedMedianTitle: "Trung vị tiết kiệm / deal (VND)",
      qualifiedMedianDesc: "Trung vị mức tiết kiệm VND trên mỗi cơ hội đạt chuẩn.",
      qualifiedBadgePrefix: "Đạt chuẩn:",
      indicativeExcludedPrefix: "Tham khảo / Loại trừ:",
      indicativeExcludedSuffix: "không cộng vào tổng đạt chuẩn",
      dealUnit: "deal",
      reasonIndicativeLabel: "Indicative/Chưa xác thực:",
      reasonStaleLabel: "Quá hạn (Stale):",
      reasonSuspiciousLabel: "Baseline bất thường (Suspicious):",
      reasonLowConfidenceLabel: "Độ tin cậy thấp:",
      webVitalsAriaLabel: "Core Web Vitals p75",
      webVitalsTitle: "Hiệu năng thực tế (Core Web Vitals p75)",
      webVitalStatus: {
        pass: "Đạt chuẩn",
        warn: "Vượt ngưỡng",
        insufficient_data: "Chưa đủ dữ liệu",
      },
      targetPrefix: "Mục tiêu:",
      samplesUnit: "mẫu",
      productionHealthAriaLabel: "Sức khỏe hệ thống và độ tươi tuyến bay",
      productionHealthTitle: "Sức khỏe hệ thống & Độ tươi dữ liệu tuyến bay",
      healthStatus: {
        GREEN: "GREEN — Ổn định",
        AMBER: "AMBER — Cần theo dõi",
        RED: "RED — Thiếu dữ liệu / Suy giảm",
      },
      capabilityLabels: {
        SERVICE_AVAILABILITY: "Khả dụng dịch vụ",
        OBSERVED_OPPORTUNITY_HEALTH: "Cơ hội quan sát",
        LIVE_VERIFY_HEALTH: "Xác minh trực tiếp",
        DATA_FRESHNESS: "Độ tươi dữ liệu",
        ROUTE_COVERAGE: "Độ phủ tuyến bay",
        WATCH_HEALTH: "Theo dõi giá",
        NOTIFICATION_HEALTH: "Gửi cảnh báo",
      },
      routeFreshnessTitle: "Độ tươi từng tuyến bay (cô lập theo tuyến)",
      freshnessFreshLabel: "Tươi:",
      freshnessDegradedLabel: "Suy giảm:",
      freshnessStaleLabel: "Quá hạn:",
      freshnessNeverAttemptedLabel: "Chưa quét:",
      routeFreshnessEmpty: "Chưa có quan sát tuyến bay nào trên phiên thiết bị này.",
      minutesAgoSuffix: "phút trước",
      noSuccessYet: "Chưa có lượt thành công",
      b2bExportAriaLabel: "Xuất dữ liệu B2B Route Intelligence",
      b2bExportTitle: "Xuất dữ liệu B2B Route Intelligence (Phi PII)",
      b2bSummaryPrefix: "Tổng hợp theo tuyến bay từ các quan sát giá hiện có:",
      b2bRoutesUnit: "tuyến bay",
      b2bSamplesUnit: "mẫu giá hợp lệ (VND, không PII, không hoa hồng).",
      b2bDownloadJson: "Tải JSON",
      b2bDownloadCsv: "Tải CSV",
      topRoutesTitle: "Tuyến bay được quan tâm nhất",
      topRoutesEmptyPrefix: "Chưa có sự kiện gắn mã tuyến. Hãy thử mở",
      topRoutesEmptyLink: "Lịch giá HAN-SGN",
      eventsUnit: "sự kiện",
      recentEventsTitle: "Nhật ký sự kiện gần nhất (tối đa 15 sự kiện)",
      recentEventsEmpty: "Chưa có sự kiện nào được ghi nhận.",
    },
    tet2027: {
      heroBadge: "Tết Đinh Mùi 2027 · Mùng 1 Tết: 06/02/2027",
      title: "Bảng theo dõi vé máy bay Tết 2027 (25/01 – 20/02/2027)",
      subtitlePrefix:
        "Tổng hợp các tuyến nội địa cao điểm chiều về quê và chiều quay lại làm việc. Vì về Tết hầu hết hành khách đều mang quà và hành lý lớn, Farely tính sẵn ",
      subtitleStrong: "tổng chi phí kèm 20kg hành lý ký gửi",
      subtitleSuffix: " để bạn so sánh công bằng giữa Vietjet và Vietnam Airlines.",
      tabOutboundHome: "Chiều về quê (Trước Tết: 25/01 – 06/02/2027)",
      tabReturnWork: "Chiều ra lại (Sau Tết: 08/02 – 20/02/2027)",
      loadErrorTitle: "Không thể tải dữ liệu vé Tết 2027 lúc này",
      loadErrorBody:
        "Kết nối tới nguồn giá quan sát đang gặp gián đoạn. Vui lòng thử lại sau ít phút.",
      retryCta: "Thử lại",
      peakWindowLabel: "Khung ngày cao điểm:",
      priorityScanBadge: "Quét ưu tiên Tết",
      lowestBaseFareLabel: "Giá vé cơ bản thấp nhất",
      totalWith20kgLabel: "Tổng kèm 20kg quà Tết",
      updatedPrefix: "Cập nhật ",
      updatedSuffix: "h trước",
      emptyFallbackPrefix:
        "Đang chờ đợt quét tươi ≤ 48h cho khung ngày Tết này. Đặt cảnh báo bên dưới để nhận email/Telegram ngay khi hãng mở thêm vé dưới ",
      emptyFallbackSuffix: ".",
      viewCalendarCta: "Xem lịch giá 90 ngày",
      alertButtonPrefix: "Báo khi ≤ ",
      detailsCta: "Chi tiết →",
    },
    alertAction: {
      missingTokenError: "Liên kết không có mã xác thực.",
      confirmSuccess: "Cảnh báo đã được xác nhận và bắt đầu hoạt động.",
      unsubscribeSuccess: "Bạn đã hủy nhận cảnh báo này.",
      genericError: "Không thể xử lý liên kết.",
      loadingTitle: "Đang xử lý…",
      successTitle: "Hoàn tất",
      errorTitle: "Không thể xử lý",
      loadingMessage: "Vui lòng chờ trong giây lát.",
      backHomeCta: "Về trang chủ",
    },
    notFound: {
      code: "404",
      title: "Không tìm thấy trang",
      description: "Đường dẫn này không tồn tại hoặc đã được chuyển sang vị trí khác.",
      backHomeCta: "Về trang chủ",
    },
    preferencesPanel: {
      title: "Tùy chọn tìm chuyến bay",
      subtitleSignedIn: "Thay đổi được lưu trên thiết bị và đồng bộ vào tài khoản của bạn.",
      subtitleGuest: "Khách chưa đăng nhập vẫn có thể lưu tùy chọn cục bộ trên trình duyệt này.",
      homeAirportLabel: "Sân bay xuất phát mặc định",
      homeAirports: {
        HAN: "HAN — Hà Nội",
        SGN: "SGN — TP. Hồ Chí Minh",
        DAD: "DAD — Đà Nẵng",
        HPH: "HPH — Hải Phòng",
      },
      budgetLabel: "Ngân sách tối đa (VND)",
      budgetCapPrefix: "Trần ngân sách:",
      budgetReferenceSuffix: "tham chiếu",
      currencyLabel: "Đơn vị tiền tệ tham chiếu",
      currencyNotePrefix: "Giá gốc luôn tính theo VND; ngoại tệ hiển thị theo tỷ giá tham chiếu cố định",
      maxStopsLabel: "Số điểm dừng tối đa",
      maxStopsOptions: {
        "0": "Bay thẳng (0 điểm dừng)",
        "1": "Tối đa 1 điểm dừng",
        "2": "Tối đa 2 điểm dừng",
      },
      favoriteRegionsLabel: "Khu vực yêu thích",
      regions: {
        domestic: "Nội địa",
        asia: "Châu Á",
        europe: "Châu Âu",
        oceania: "Châu Đại Dương",
        americas: "Châu Mỹ",
        middle_east: "Trung Đông",
        africa: "Châu Phi",
      },
      allowSelfTransferTitle: "Cho phép tự nối chuyến (Self-transfer)",
      allowSelfTransferDescription:
        "Chuyến bay vé rời có thể rẻ hơn nhưng bạn tự chịu trách nhiệm nếu trễ nối chuyến.",
      savingButton: "Đang lưu...",
      saveButton: "Lưu tùy chọn",
      statusSavedSynced: "Đã lưu tùy chọn trên thiết bị và đồng bộ lên tài khoản.",
      statusSavedLocalSyncFailed:
        "Đã lưu tùy chọn trên thiết bị (chưa thể đồng bộ lên máy chủ lúc này).",
      statusSavedGuest: "Đã lưu tùy chọn trên trình duyệt này.",
    },
    dataRightsPanel: {
      title: "Xuất hoặc xóa dữ liệu tài khoản",
      signInPrompt: "Đăng nhập tại trang Tài khoản để xuất dữ liệu hoặc yêu cầu xóa tài khoản.",
      exportButton: "Tải dữ liệu của tôi",
      exportSuccess: "Đã tạo tệp xuất dữ liệu.",
      exportError: "Không thể xuất dữ liệu lúc này.",
      deleteWarningPrefix: "Xóa tài khoản là vĩnh viễn. Nhập",
      deleteWarningSuffix: "để xác nhận.",
      deleteConfirmationAriaLabel: "Xác nhận xóa tài khoản",
      deleteButton: "Xóa vĩnh viễn tài khoản",
      deleteSuccess: "Tài khoản và dữ liệu gắn với tài khoản đã được xóa.",
      deleteError: "Không thể xóa tài khoản lúc này. Dữ liệu không được coi là đã xóa.",
    },
    planTiersSummary: {
      sectionAriaLabel: "Phạm vi gói Free và Premium",
      title: "Phạm vi tính năng Free & Premium",
      subtitlePrefix: "Gói",
      subtitleMiddle: "giữ nguyên toàn bộ năng lực khám phá cơ hội cốt lõi và giới hạn tối đa",
      alertLimitUnit: "cảnh báo theo dõi",
      activeWatchCountPrefix: "đang dùng",
      commissionBiasPrefix: "Cam kết",
      commissionBiasSuffix: "thiên lệch hoa hồng trong Deal Score",
      retainsCoreBadge: "Giữ nguyên khám phá cốt lõi",
      watchLimitLabel: "Giới hạn theo dõi:",
      unlimitedWatchAlerts: "Không giới hạn cảnh báo theo dõi",
      limitedWatchAlertsPrefix: "Tối đa",
      capabilityColumn: "Năng lực",
      coreBadge: "Cốt lõi",
      capabilityEnabledLabel: "Có",
      capabilityDisabledLabel: "Không",
      tierDescriptions: {
        free: "Khám phá cơ hội bay cốt lõi, ngữ cảnh lịch sử giá và cảnh báo rủi ro minh bạch.",
        premium:
          "Ma trận theo dõi đa khu vực, cảnh báo không giới hạn và phân tích hành trình nâng cao với Deal Score công bằng như nhau.",
      },
      capabilities: {
        core_deal_feed: "Bảng tin cơ hội bay cốt lõi",
        price_history: "Lịch sử biến động giá",
        risk_warnings: "Cảnh báo rủi ro tự nối chuyến & vé tách",
        true_cost_breakdown: "Phân tích tổng chi phí thực tế",
        deal_comparison: "So sánh các lựa chọn chuyến bay",
        basic_watch_alerts: "Theo dõi giá cơ bản (tối đa 5 cảnh báo)",
        unlimited_watch_alerts: "Không giới hạn cảnh báo theo dõi",
        multi_region_matrix: "Ma trận theo dõi đa khu vực",
        advanced_trip_budget_optimizer: "Tối ưu ngân sách chuyến đi nâng cao",
        priority_price_forecasts: "Dự báo xu hướng giá ưu tiên",
        intelligence_exports: "Xuất dữ liệu phân tích hành trình",
      },
    },
  },
  en: {
    nav: {
      ariaLabel: "Primary navigation",
      brandAriaLabel: "Farely — Home",
      findFlights: "Find Flights",
      calendar90d: "90-Day Calendar",
      travelCalendar: "Travel Calendar",
      exploreCheap: "Where to Fly Cheap",
      tripAdvisor: "Trip Advisor",
      tet2027: "Tet 2027",
      deals: "Flight Deals",
      watchAlerts: "Price Alerts",
      createAlert: "Create Alert",
      exploreAriaLabel: "Explore destinations",
      accountAriaLabel: "Personal account",
      openMenu: "Open menu",
      closeMenu: "Close menu",
      authAction: "Sign in / Sign up",
      languageToggleAriaLabel: "Switch language to Vietnamese",
      languageLabelVi: "VI",
      languageLabelEn: "EN",
      currencySelectorAriaLabel: "Select display currency",
      currencyLabels: {
        VND: "VND — Vietnamese Dong",
        USD: "USD — US Dollar",
        SGD: "SGD — Singapore Dollar",
        THB: "THB — Thai Baht",
        JPY: "JPY — Japanese Yen",
        KRW: "KRW — South Korean Won",
      },
      skipToContent: "Skip to content",
    },
    bottomNav: {
      ariaLabel: "Primary mobile navigation",
      search: "Search",
      deals: "Deals",
      watch: "Watch",
      saved: "Saved",
    },
    footer: {
      tagline:
        "Independent airfare observation and fare-comparison intelligence. Helps travelers identify noteworthy fares backed by empirical price evidence.",
      links: {
        deals: "Deals",
        calendar90d: "90-Day Calendar",
        exploreCheap: "Explore",
        travelCalendar: "Travel Calendar",
        tet2027: "Tet 2027",
        search: "Search",
        advisor: "Trip Advisor",
        watch: "Watch",
        saved: "Saved",
        metrics: "Metrics",
        privacy: "Privacy",
        terms: "Terms",
        support: "Support",
      },
      copyright: "© 2026 Farely, Inc. All rights reserved.",
      freshnessDisclosure:
        "Displayed fares reflect observed snapshots at the time recorded. Actual airline or agency prices may change at any time before booking is completed.",
      affiliateDisclosure:
        "Partner affiliate disclosure: Farely may earn a commission when you complete a booking through labeled partner links, at no extra cost to you and without affecting deal ranking.",
      currencyDisclosure:
        "Canonical pricing is in VND. Converted foreign currency amounts are for reference only based on the latest published reference rate.",
    },
    freshness: {
      recent: "Updated recently",
      underOneHour: "Updated under 1 hour ago",
      hoursAgoPrefix: "Updated",
      hoursAgoSuffix: "hours ago",
      staleWarning: "Data may be stale; verify live availability before booking.",
    },
    confidence: {
      high: "High confidence",
      medium: "Medium confidence",
      low: "Low confidence",
    },
    disclosures: {
      affiliateBadge: "Partner link",
      affiliateSummary:
        "Farely may earn a commission from partners when you complete a booking via labeled links.",
      currencyReferencePrefix: "reference",
      currencyDisclaimer:
        "Converted amounts are for reference only; final settlement uses the airline or agency billing currency.",
    },
    home: {
      heroBadge: "Independent airfare monitoring & comparison",
      heroTitleLead: "Know which fares",
      heroTitleHighlight: "are truly worth watching.",
      heroSubtitle:
        "Farely does not sell tickets or take commissions to inflate prices. We continuously scan and benchmark observed fares against 30–90 day historical price series before you decide to buy.",
      ctaDeals: "Explore today's deals",
      ctaCalendar90d: "90-Day Calendar",
      ctaTravelCalendar: "Travel Calendar",
      ctaTripAdvisor: "Trip Budget Advisor",
      ctaTet2027: "Tet 2027 Fares",
      ctaCreateAlert: "Create Price Alert",
      originLabel: "From",
      destinationLabel: "To",
      destinationPlaceholder: "Airport code or city",
      departDateLabel: "Depart from",
      returnDateLabel: "Return by",
      searchSubmitAriaLabel: "Filter observed flights",
      categories: {
        all: "All routes",
        domestic: "Domestic VN",
        asia: "Southeast Asia",
        eastAsia: "East Asia",
        direct: "Nonstop",
        deepDiscount: "30%+ Off",
      },
      detailedFilters: "All filters",
      feedTitleQualified: "Historically Verified Fare Drops",
      feedTitleLowest: "Lowest Observed Fares",
      feedSubtitleQualifiedPrefix: "Verified",
      feedSubtitleQualifiedSuffix:
        "routes below historical median (≥ 8 independent scan days, medium+ confidence).",
      feedSubtitleLowest:
        "No routes have accumulated ≥ 8 historical days to qualify as verified discounts yet. Below are the lowest fares observed in the past 48 hours.",
      staleBannerTitle: "Available data is over 6 hours old",
      staleBannerHoursPrefix: "updated",
      staleBannerHoursSuffix: "hours ago",
      staleBannerBody:
        "Fares older than 48 hours have been removed; please verify live prices before booking.",
      emptyTitle: "Lowest observed fares — no fresh observations in the past 48 hours",
      emptyBody:
        "We do not display fares older than 48 hours or discount percentages without 8 days of history. Create an alert to be notified when your route drops below your target price.",
      emptyCta: "Create an alert for your route",
      promoValidUntilPrefix: "Valid until",
      promoMinFarePrefix: "Min fare",
      promoNoMinFare: "No minimum fare",
      promoMoreSuffix: "more offers",
      promoSourcePrefix: "Source:",
      principlesTitle: "3 Principles Behind Farely's Fare Intelligence",
      principlesSubtitle:
        "Transparent answers: Is this fare noteworthy, what is the evidence, and what should you do next.",
      principle1Title: "Transparent, Independent Data",
      principle1Body:
        "Discount percentages are only shown once at least 8 historical scan days and medium-or-higher confidence are reached.",
      principle2Title: "Hidden Costs Exposed",
      principle2Body:
        "Breaks down checked baggage, seat selection fees, and self-transfer risks before you pay.",
      principle3Title: "Alerts on Real Price Drops",
      principle3Body:
        "Track the routes you care about and get notified only when verified fares hit your target.",
    },
    dealCard: {
      confidenceHigh: "Confidence: High",
      confidenceMedium: "Confidence: Med",
      confidenceLow: "Confidence: Low",
      watchAriaLabel: "Watch price",
      removeBookmarkAriaLabel: "Remove saved deal",
      saveBookmarkAriaLabel: "Save deal",
      cardAriaPrefix: "Flight details",
      cardAriaTo: "to",
      imageAltFrom: "flight from",
      internationalFallback: "International",
      needsVerification: "Needs price verification",
      nonstop: "Nonstop",
      stopSingular: "stop",
      stopPlural: "stops",
      roundTripPassenger: "Round-trip · 1 adult",
      oneWayPassenger: "One-way · 1 adult",
      departPrefix: "Depart",
      savedPriceLabel: "Saved price",
      priceChangeLabel: "Change",
      priceUnchanged: "Unchanged",
      awaitingRescan: "Awaiting new scan",
      insufficientHistory: "Insufficient price history",
      detailsCta: "Details →",
    },
    dealsPage: {
      title: "Observed Flight Fare Opportunities",
      subtitleLoading: "Comparing observed fares from the latest 48-hour scan cycles…",
      subtitleEmpty: "All monitored routes are currently at normal fare levels.",
      subtitleQualifiedPrefix: "Tracking",
      subtitleQualifiedMiddle: "fresh itineraries from the past 48 hours (",
      subtitleQualifiedSuffix: "with sufficient history for verified discounts).",
      subtitleLowestPrefix: "Lowest observed fares across",
      subtitleLowestSuffix: "itineraries in the past 48 hours (accumulating ≥ 8 days of history).",
      createAlert: "Create price alert",
      filtersButton: "Filters",
      originLabel: "Origin",
      allOrigins: "All origins",
      monthLabel: "Travel month",
      allMonths: "All months",
      monthOptionPrefix: "Month",
      budgetLabel: "Max budget",
      allBudgets: "All budgets",
      budgetUnderPrefix: "Under",
      stopsLabel: "Stops",
      directOnlyActive: "✓ Nonstop only (0 stops)",
      allStops: "All stops",
      sortLabel: "Sort by",
      sortOptions: {
        score: "Best recommendations (score × confidence)",
        personalized: "Best for you (personalized)",
        discount: "Biggest discount",
        price_asc: "Price: low to high",
        date_near: "Earliest departure",
      },
      staleBannerTitle: "Observed data is over 6 hours old",
      staleBannerAgePrefix: "last scanned",
      staleBannerAgeSuffix: "hours ago",
      staleBannerBody:
        "Fares older than 48 hours are hidden from the default list; please verify live prices directly before booking.",
      monitoringBannerTitle: "Lowest observed fares:",
      monitoringBannerBody:
        "The routes below do not yet have ≥ 8 independent scan days or are not below their historical median, so they are not labeled as discount deals.",
      monitoringBannerCta: "Get alerted when prices drop →",
      showingPrefix: "Showing",
      showingOf: "of",
      showingSuffix: "itineraries",
      personalizedNote: "· Ranked by your preferences (origin, budget, region)",
      pageLabel: "Page",
      loadingText: "Loading observed fare data…",
      emptyTitle: "Lowest observed fares",
      emptyBody:
        "No qualifying fare observations in the past 48 hours match these filters. Create a price alert to get notified by email or Telegram as soon as a fare drops to your target.",
      promoValidUntilPrefix: "Valid until",
      promoMinFarePrefix: "Min fare",
      promoNoMinFare: "No minimum fare",
      promoMoreSuffix: "more offers",
      prevPageAriaLabel: "Previous page",
      nextPageAriaLabel: "Next page",
      baggageToggleLabel: "Include 20kg checked baggage",
      baggageToggleActive: "20kg baggage fee included",
      baggageTariffNote:
        "Static reference tariffs (updated 2026-12-03): Vietnam Airlines includes 23kg in Standard/Saver Economy (0 VND); Vietjet Air, AirAsia, and Scoot add per-leg 20kg fees. Carriers without a static tariff are marked unverified, never assumed 0 VND.",
      baggageIncludedLabel: "Checked baggage included (0 VND per carrier tariff)",
      baggageFeePrefix: "+20kg baggage:",
      baggageEstimatedPrefix: "Est. +20kg baggage:",
      baggageUnknownLabel: "20kg baggage fee unverified (not assumed 0 VND — verify at booking)",
      baggageTotalPrefix: "Total w/ 20kg:",
      baggageSourcePrefix: "Source:",
      baggageUpdatedPrefix: "Updated:",
      tripMatrixTitle: "Flexible date × duration matrix (3–7 days)",
      tripMatrixSubtitlePrefix: "Observed round-trip totals for",
      tripMatrixSubtitleAnd: "and return",
      tripMatrixCombosSuffix: "valid combinations",
      tripMatrixCheapestPrefix: "Cheapest:",
      tripMatrixDepartureCol: "Outbound date",
      tripMatrixDurationSuffix: "days",
      tripMatrixOutboundFromPrefix: "Out from",
      tripMatrixReturnPrefix: "Ret",
      tripMatrixDaysUnit: "days",
      tripMatrixAriaDepart: "Depart",
      tripMatrixAriaReturn: "return",
      tripMatrixAriaTotal: "total",
      tripMatrixAriaUpdated: "updated",
      tripMatrixAriaNoPair: "no round-trip pair",
      tripMatrixNeedsVerificationTitle: "Needs verification before booking",
      tripMatrixSelectedTitle: "Selected combination details",
      tripMatrixOutboundLegLabel: "Outbound",
      tripMatrixReturnLegLabel: "Return",
      tripMatrixApplyDatesButton: "Apply these dates",
      loadErrorTitle: "Unable to load fare opportunities right now",
      loadErrorBody:
        "The connection to the observed fare feed and fallback cache was temporarily interrupted. Please try again in a moment.",
      retryCta: "Try again",
    },
    searchPage: {
      allDestinations: "All destinations",
      bkkMetroLabel: "Bangkok - All airports (BKK, DMK)",
      tyoMetroLabel: "Tokyo - All airports (NRT, HND)",
      badgeLiveAndHistory: "Live search & historical comparison",
      badgeObservedOnly: "Filter on observed fare data (past 48 hours)",
      title: "Search Flight Opportunities",
      subtitlePrefix: "Filter observed fares (",
      subtitleSuffix: ") by origin, date range, and budget.",
      createAlert: "Create price alert",
      originLabel: "Origin",
      destinationLabel: "Destination (optional)",
      destinationPlaceholder: "Filter by airport code (BKK, DXB, LHR) or city",
      departRangeLabel: "Departure date range",
      departFromAriaLabel: "Departure date from",
      departToAriaLabel: "Departure date to",
      budgetLabel: "Max budget",
      stopsLabel: "Max stops",
      stopsOptions: {
        direct: "0 (Nonstop)",
        oneStop: "1 stop",
        twoPlusStops: "2+ stops",
      },
      durationLabel: "Max flight duration",
      durationOptions: {
        unlimited: "Unlimited",
        hours3: "3 hours (180 min)",
        hours5: "5 hours (300 min)",
        hours8: "8 hours (480 min)",
        hours12: "12 hours (720 min)",
      },
      scanningButton: "Scanning live...",
      directSearchButton: "Search live",
      resultsCountSuffix: "Matching Deals",
      summaryOriginPrefix: "From:",
      summaryBudgetPrefix: "Budget ≤",
      providerUnavailableNotice: "Showing latest cached observed fare data.",
      emptyTitle: "Lowest observed fares — no itineraries match your current filters",
      emptyBody:
        "Try expanding your budget, departure date range, or create a price alert to be notified when this route drops.",
      emptyCtaPrefix: "Create alert for route",
      selfTransferTitle: "Self-transfer route combinations (≥ 120 min buffer)",
      selfTransferSubtitle:
        "Separate-ticket combinations built from observed legs with at least a 120-minute buffer. Airlines do not protect missed connections.",
      selfTransferCountSuffix: "combinations",
      riskLevels: {
        low: "Low risk",
        medium: "Medium risk",
        high: "High risk",
      },
      connectionPrefix: "Layover",
      minutesSuffix: "min",
      totalDurationPrefix: "Total flight time",
      separateTicketPrefix: "Separate tickets (Self-transfer):",
      airportChangeBadge: "Airport change required",
      visaTransitBadge: "Transit visa check required",
      confirmationCheckboxLabel:
        "I understand this is a separate-ticket self-transfer itinerary and I am responsible if I miss the next leg.",
      baggageToggleLabel: "Include 20kg checked baggage",
      baggageToggleActive: "20kg baggage fee included",
      baggageTariffNote:
        "Static reference tariffs (updated 2026-12-03): Vietnam Airlines includes 23kg in Standard/Saver Economy (0 VND); Vietjet Air, AirAsia, and Scoot add per-leg 20kg fees. Carriers without a static tariff are marked unverified, never assumed 0 VND.",
      baggageIncludedLabel: "Checked baggage included (0 VND per carrier tariff)",
      baggageFeePrefix: "+20kg baggage:",
      baggageEstimatedPrefix: "Est. +20kg baggage:",
      baggageUnknownLabel: "20kg baggage fee unverified (not assumed 0 VND — verify at booking)",
      baggageTotalPrefix: "Total w/ 20kg:",
      baggageSourcePrefix: "Source:",
      baggageUpdatedPrefix: "Updated:",
      tripMatrixTitle: "Flexible date × duration matrix (3–7 days)",
      tripMatrixSubtitlePrefix: "Observed round-trip totals for",
      tripMatrixSubtitleAnd: "and return",
      tripMatrixCombosSuffix: "valid combinations",
      tripMatrixCheapestPrefix: "Cheapest:",
      tripMatrixDepartureCol: "Outbound date",
      tripMatrixDurationSuffix: "days",
      tripMatrixOutboundFromPrefix: "Out from",
      tripMatrixReturnPrefix: "Ret",
      tripMatrixDaysUnit: "days",
      tripMatrixAriaDepart: "Depart",
      tripMatrixAriaReturn: "return",
      tripMatrixAriaTotal: "total",
      tripMatrixAriaUpdated: "updated",
      tripMatrixAriaNoPair: "no round-trip pair",
      tripMatrixNeedsVerificationTitle: "Needs verification before booking",
      tripMatrixSelectedTitle: "Selected combination details",
      tripMatrixOutboundLegLabel: "Outbound",
      tripMatrixReturnLegLabel: "Return",
      tripMatrixApplyDatesButton: "Apply these dates",
      promoValidUntilPrefix: "Valid until",
      promoMinFarePrefix: "Min fare",
      promoNoMinFare: "No minimum fare",
      promoMoreSuffix: "more offers",
      promoSourcePrefix: "Source:",
      promoDisclaimer:
        "Airline and bank offers are subject to provider eligibility terms and do not alter Deal Score or observed-fare ranking.",
      userPromoTitle: "Apply your bank-card or airline promo",
      userPromoAssumptionBadge: "User-entered estimate",
      userPromoLabelField: "Card / promo label (optional)",
      userPromoLabelPlaceholder: "e.g. Visa Platinum / SAVE10",
      userPromoKindField: "Discount type",
      userPromoKindFixed: "Fixed (VND)",
      userPromoKindPercent: "Percent (%)",
      userPromoAmountField: "Discount amount",
      userPromoAmountPlaceholderFixed: "e.g. 200000",
      userPromoAmountPlaceholderPercent: "e.g. 10",
      userPromoMaxField: "Max cap (VND)",
      userPromoMinFareField: "Min fare (VND)",
      userPromoClearButton: "Clear promo",
      userPromoDefaultProvider: "User-entered card / promo",
      userPromoPostFarePrefix: "Est. fare after promo:",
      userPromoAdjustedWith20kgPrefix: "Est. total w/ 20kg after promo:",
      userPromoAdjustedTrueCostPrefix: "Est. true cost after promo:",
      userPromoNotMatchedLabel:
        "Your entered promo does not apply to this fare or minimum-fare threshold.",
      userPromoMinFareUnmatchedLabel:
        "Observed fare is below the minimum fare required by your entered promo.",
      userPromoInvalidPrefix: "Invalid promotion input:",
      userPromoInvalidGeneric:
        "Please enter a valid positive discount (up to 100% for percent) and valid optional cap/minimum fare.",
      userPromoDisclosure:
        "User-entered estimate (user_entered), not a verified partner catalog offer. Deal Score, result ranking, and base observed fares remain unmodified.",
    },
    explorePage: {
      heroBadge: "Explore by real budget",
      heroTitlePrefix: "Where to fly cheap from",
      heroOriginAll: "Vietnam",
      heroWindowAll: "in the next 90 days?",
      heroWindowMonthPrefix: "in",
      heroSubtitle:
        "Choose a departure airport, travel month, and max budget to rank all destinations by the lowest observed fare (fresh ≤ 48h).",
      originLabel: "Departure",
      originGroupVietnam: "Vietnam",
      originGroupRegional: "Asia-Pacific (Regional Hubs)",
      originGroupGlobal: "Global Long-Haul Hubs",
      originLabels: {
        HAN: "Hanoi (HAN)",
        SGN: "Ho Chi Minh City (SGN)",
        DAD: "Da Nang (DAD)",
        HPH: "Hai Phong (HPH)",
        CXR: "Nha Trang (CXR)",
        PQC: "Phu Quoc (PQC)",
        ALL: "All departure airports",
      },
      monthLabel: "Departure month",
      allMonthsOption: "Next 90 days (all months)",
      monthOptionPrefix: "Month",
      budgetLabel: "Max budget / passenger",
      budgetOptions: {
        unlimited: "Unlimited budget",
        under2m: "Under 2,000,000₫",
        under3_5m: "Under 3,500,000₫",
        under5m: "Under 5,000,000₫",
        under10m: "Under 10,000,000₫",
      },
      queryLabel: "Quick filter by destination",
      queryPlaceholder: "e.g. Da Nang, Bangkok...",
      regionalHubsLabel: "Asia-Pacific regional hubs:",
      globalHubsLabel: "Global long-haul hubs:",
      referenceCurrencyLabel: "Reference currency:",
      referenceConversionPrefix: "Reference conversion",
      fixedRateLabel: "Fixed rate:",
      updatedLabel: "Updated:",
      include20kgLabel:
        "Rank by True Total Cost (includes 20kg checked bag for Vietjet/AirAsia/Scoot)",
      foundCountPrefix: "Found",
      foundCountSuffix: "matching destinations",
      matrixTitle: "Cheapest destinations by airport & month",
      matrixSubtitle:
        "Click any cell to filter by that departure airport and month.",
      matrixIncludes20kg: "Includes 20kg checked bag",
      matrixOriginHeader: "Origin",
      emptyTitle: "No destinations match the current filters",
      emptyBody:
        "Try raising your budget, selecting “All departure airports”, or checking the 90-day fare calendar on popular routes.",
      emptyClearButton: "Clear filters",
      emptyRouteCalendarLink: "View HAN → SGN fare calendar",
      cheapestRankSuffix: "cheapest",
      directAvailableBadge: "Direct available",
      departFromPrefix: "Departing from",
      departDatePrefix: "Date",
      optionsSuffix: "options",
      visaStatus: {
        DOMESTIC: "Domestic · No visa needed",
        VISA_EXEMPT: "Visa-free",
        VISA_EXEMPT_DAYS_PREFIX: "Visa-free (≤",
        VISA_EXEMPT_DAYS_SUFFIX: "days)",
        EVISA_OR_CONDITIONAL: "E-visa / Conditional",
        VISA_REQUIRED: "Visa required",
        UNKNOWN: "Visa info unavailable",
      },
      visaFilterLabel: "Visa entry (VN passport):",
      visaFilterOptions: {
        ALL: "All destinations",
        DOMESTIC_OR_VISA_FREE: "Domestic or visa-free",
        EVISA_INCLUDED: "E-visa included",
      },
      destinationCostAssumedLabel: "Destination cost (assumed):",
      destinationCostUnknownLabel: "Destination cost:",
      destinationCostUnknownValue: "No reference data yet",
      destinationCostPerNightSuffix: "/night",
      destinationCostNightsLabel: "nights",
      totalWith20kgPrefix: "Total incl. 20kg bag from",
      lowestFarePrefix: "Lowest fare from",
      referenceTag: "reference",
      baseFareLabel: "Base fare",
      hoursAgoSuffix: "h ago",
      calendar90dCta: "90-day calendar",
      viewCheapestCta: "View cheapest fare →",
      loadErrorTitle: "Unable to load cheap destinations right now",
      loadErrorBody:
        "The connection to the observed fare feed and fallback cache was temporarily interrupted. Please try again in a moment.",
      retryCta: "Try again",
    },
    watchPage: {
      title: "Watched Flight Routes",
      subtitle:
        "Periodic monitoring ledger. Farely checks each scan cycle against your target and notifies you only when real price changes occur.",
      totalRoutesLabel: "Total routes:",
      createWatchCta: "Create new watch",
      consentPrefix: "I confirm I am ",
      consentMiddle:
        " years or older, agree to Farely processing price-watch information, and accept the ",
      consentAnd: " and ",
      privacyPolicyLink: "Privacy Policy",
      termsOfServiceLink: "Terms of Service",
      loadingText: "Loading watch ledger…",
      emptyTitle: "No watched routes in your ledger yet",
      emptyBody:
        "When viewing a deal on Farely, click [Watch] to receive alerts when fares hit your target price.",
      emptyCta: "Explore today's deals",
      deleteConfirm: "Are you sure you want to stop watching this route?",
      statusDegraded: "MONITORING DEGRADED",
      badgeTargetMet: "TARGET MET",
      badgeAboveTarget: "ABOVE TARGET",
      badgeNoRecentData: "NO RECENT DATA",
      lastCheckedPending: "Awaiting first scan",
      lastCheckedJustNow: "Just now",
      minutesAgoSuffix: "m ago",
      hoursAgoSuffix: "h ago",
      daysAgoSuffix: "d ago",
      datePrefix: "Dates:",
      dateToSeparator: "to",
      anyDates: "Any travel dates",
      maxStopsPrefix: "· Max",
      maxStopsSuffix: "stops",
      alertEmailPrefix: "· Alerts to",
      resumeTitle: "Resume watching",
      pauseTitle: "Pause",
      resumeLabel: "Resume",
      pauseLabel: "Pause",
      viewMatchedTitle: "View best matching fare details",
      viewMatchedLabel: "View match",
      viewDealsTitle: "View available deals",
      viewDealsLabel: "View deals",
      deleteLabel: "Delete watch",
      targetLabel: "Target",
      anyPriceDrop: "Any good price drop",
      lowestObservedLabel: "Lowest observed fare",
      awaitingScan: "Awaiting scan",
      cheaperThanTargetPrefix: "Below target by",
      exactTarget: "At target (0₫)",
      aboveTargetPrefix: "Above target by +",
      lastCheckedLabel: "Last checked",
      statusLabel: "Status",
      statusMatched: "Matching fare found",
      statusNoNewScan: "No recent scan",
      statusActive: "Actively monitoring",
      baggageToggleLabel: "Include 20kg checked baggage",
      baggageToggleActive: "Evaluating target with 20kg baggage",
      baggageTariffNote:
        "Adding 20kg checked-baggage fees from carrier tariffs for true-cost target evaluation; verify final baggage fees at booking.",
      lowestObservedWithBaggageLabel: "Effective fare w/ 20kg",
      baggageFeeIncludedPrefix: "Incl. 20kg fee:",
      baggageIncludedZeroLabel: "Baggage included (0₫)",
      quotaStatusPrefix: "Active alerts (Free tier):",
      quotaLimitNoticeTitle: "Free-tier limit of 5 active watch alerts reached",
      quotaLimitNoticeBody:
        "You have reached the maximum number of active watch alerts included in the Free tier. Pause or delete an existing watch to create a new one, or review the Free vs Premium tier comparison below.",
    },
    savedPage: {
      title: "Saved Opportunities",
      subtitle:
        "Track saved fares over time and compare price changes against the latest 48-hour scan.",
      itineraryCountSuffix: "itineraries",
      loadingText: "Loading saved data…",
      emptyBody: "No opportunities have been saved to your watchlist yet.",
      emptyCta: "Explore today's deals",
      airlineUpdating: "Updating airline",
      expiresFromSaved: "Updated from saved snapshot",
      savedInsightReason: "Saved itinerary for price movement tracking.",
      savedInsightTag: "Saved",
      savedInsightRiskDetails: "Re-verify the latest fare before booking.",
      savedInsightNote: "Continue monitoring price movements.",
      tripPlansAriaLabel: "Saved trip plans",
      tripPlansTitle: "Saved Trip Plans",
      tripPlansSubtitle:
        "Review budget configurations saved from the Trip Advisor or reopen to refine them.",
      tripPlansCountSuffix: "plans",
      openAdvisorCta: "Open Advisor",
      tripPlansEmptyBody: "No budget plans have been saved from the Trip Advisor yet.",
      tripPlansEmptyCta: "Plan a trip in Advisor",
      departFromPrefix: "Departing from",
      budgetPrefix: "Budget:",
      daysUnit: "days",
      travelersUnit: "travelers",
      savedOnPrefix: "Saved on",
      continueInAdvisor: "Continue in Advisor",
      copyButton: "Copy",
      copiedButton: "Copied",
      downloadMdButton: "Download .md",
      downloadJsonButton: "Download JSON",
      deleteButton: "Delete",
      copyAriaPrefix: "Copy summary for plan",
      downloadMdAriaPrefix: "Download text summary for plan",
      downloadJsonAriaPrefix: "Download JSON for plan",
      deleteAriaPrefix: "Delete plan",
      exportDisclaimer:
        "Copied summaries and downloaded files are reference-only (non-live), not live quotes or holds.",
      clipboardUnavailablePrefix: "Clipboard is unavailable for plan",
      clipboardUnavailableSuffix: "Please use Download .md or Download JSON.",
      copiedNoticePrefix: "Copied summary for plan",
      copiedNoticeSuffix: "(reference-only non-live data).",
      copyFailedPrefix: "Failed to copy summary for plan",
      copyFailedSuffix: "Please try downloading .md or .json.",
      downloadedNoticePrefix: "Downloaded",
      comparisonAriaLabel: "Side-by-side real cost comparison for saved opportunities",
      comparisonTitle: "Real Cost & Tradeoff Comparison",
      comparisonSubtitlePrefix:
        "Compare ticket fare, real total cost, flight duration, stops, and risk across",
      comparisonSubtitleSuffix: "saved itineraries.",
      dominatedCountSuffix: "dominated options",
      colItinerary: "Itinerary",
      colTicketPrice: "Ticket Fare",
      colRealTotal: "Real Total Cost",
      colDuration: "Flight Duration",
      colStops: "Stops",
      colRisk: "Risk",
      colRefundPolicy: "Refund / Change",
      colTradeoff: "Tradeoff (vs. cheapest)",
      lowestTotalCostBadge: "Lowest total cost",
      dominatedBadge: "Dominated",
      nonstopLabel: "Nonstop",
      stopsSuffix: "stops",
      unknownLabel: "Unknown",
      unknownRefundPolicy: "Policy unknown",
      cheapestReferenceNote: "Lowest-cost reference option.",
      durationMinutesUnit: "min",
      riskLow: "Low",
      riskMedium: "Medium",
      riskHigh: "High",
      tripBudgetTitle: "Estimated Total Trip Budget",
      nightsUnit: "nights",
      tripBudgetSubtitle:
        "Combines observed flight fares with reference destination costs (lodging, food/local transit, visa, insurance & contingency).",
      nightsSelectorLabel: "Nights:",
      customNightsSrOnly: "Enter custom number of nights",
      customNightsAriaLabel: "Number of nights",
      lowestBudgetBadge: "Lowest estimated budget",
      partialEstimatePrefix: "Partial estimate (",
      partialEstimateSuffix: "Unknown items)",
      totalEstimatedBudgetPrefix: "Estimated total budget",
      insufficientData: "Insufficient data",
      epistemicObserved: "Observed flight",
      epistemicUserAdjusted: "User adjusted",
      epistemicUnknown: "Unknown",
      epistemicAssumed: "Assumed reference",
      epistemicFooterPrefix: "Flight fares are observed data (",
      epistemicFooterMiddle1:
        "); lodging, food/local transit, visa, insurance, and contingency are reference assumptions (",
      epistemicFooterMiddle2: "). Any item without data keeps the ",
      epistemicFooterSuffix: " (“Unknown”) label and is never coerced to 0₫.",
      budgetCategoryLabels: {
        flight: "Observed flight fare",
        lodging: "Lodging (hotel)",
        daily_living: "Food & local transit",
        visa_entry: "Visa / entry fee",
        insurance: "Travel insurance",
        contingency: "Contingency buffer",
      },
    },
    authAndLegal: {
      auth: {
        title: "Farely Account",
        subtitle: "Sync your Watch list and Saved deals securely across devices.",
        signedInEmailLabel: "Signed in as:",
        fallbackUserLabel: "User account",
        manageWatchLink: "Manage watch alerts",
        savedDealsLink: "Saved deals",
        signOutButton: "Sign out",
        signedOutMessage: "Signed out.",
        newPasswordLabel: "New password",
        newPasswordPlaceholderPrefix: "At least",
        newPasswordPlaceholderSuffix: "characters",
        accountEmailLabel: "Account email",
        emailAriaLabel: "Email",
        forgotPasswordHint: "We will send a password reset link to this email.",
        emailLabel: "Email",
        passwordLabel: "Password",
        passwordAriaLabel: "Password",
        forgotPasswordLink: "Forgot password?",
        passwordMinLengthPrefix: "Password requires at least",
        passwordMinLengthSuffix: "characters.",
        consentPrefix: "I confirm that I am ",
        consentAgeSuffix: " years old or older, and have read and agree to the ",
        privacyPolicyLink: "Privacy Policy",
        consentAnd: " and ",
        termsOfServiceLink: "Terms of Service",
        consentPeriod: ".",
        submitSignIn: "Sign in",
        submitSignUp: "Create account",
        submitForgotPassword: "Send password reset link",
        submitResetPassword: "Save new password",
        switchToSignUp: "Don't have an account? Sign up",
        switchToSignIn: "Already have an account? Sign in",
        backToSignIn: "Back to sign in",
        continueWithoutAuth: "Continue browsing deals without signing in",
        supabaseNotConfiguredError: "Sign-in is unavailable because Supabase Auth is not configured.",
        invalidEmailError: "Please enter a valid email address.",
        resetEmailSendError: "Unable to send the password reset email right now. Please try again later.",
        resetEmailSentMessage: "Password reset instructions sent. Please check your inbox.",
        newPasswordTooShortPrefix: "New password must be at least",
        newPasswordTooShortSuffix: "characters.",
        passwordUpdateError: "Unable to update your password. Your reset session may have expired.",
        passwordUpdatedMessage: "Password reset successful! You can now sign in with your new password.",
        signUpConfirmEmailMessage: "Account created. Please check your email to confirm before signing in.",
        signInSuccessMessage: "Signed in successfully.",
      },
      privacy: {
        eyebrow: "Privacy",
        title: "Farely Privacy Policy",
        updatedAt: "Last updated December 16, 2026",
        fareDataTitle: "Fare data",
        fareDataBody: "Farely stores fare observations, routes, airlines, observation timestamps, and source links to establish median fare baselines and verify authenticity. Observed fares are not a guarantee of airline seat availability.",
        userDataTitle: "Data you provide",
        userDataBody: "When you create an account or subscribe to price alerts, we process your email address, route criteria, budget, and notification preferences. Farely does not request or store passport numbers, national IDs, or bank payment card details.",
        usageAnalyticsTitle: "Usage analytics",
        usageAnalyticsBody: "The product only records basic anonymous interactions such as viewing details, saving deals, sharing, and creating alerts to improve the user experience.",
        purposeSharingTitle: "Purpose and sharing",
        purposeSharingBody: "Data is used solely to deliver the fare alerts you requested and to prevent spam or abuse. Farely does not sell or share user data with third-party advertisers.",
        subProcessorsTitle: "Third-party data processors (Sub-processors)",
        subProcessorsIntro: "To operate the service, Farely uses the following infrastructure and sub-processing providers:",
        subProcessors: {
          supabase: "PostgreSQL database, account authentication, and server-side functions.",
          turnstile: "Bot verification and abuse prevention on alert subscription forms.",
          resend: "Sends double opt-in confirmation emails and fare change notifications.",
          telegram: "Delivers fare alerts via the Telegram Bot API when you explicitly opt in to Telegram notifications.",
          github: "Hosts source code and runs scheduled data ingestion and retention cleanup jobs via GitHub Actions.",
        },
        crossBorderTitle: "Storage and cross-border data transfers",
        crossBorderBody: "Your data may be stored and processed on server infrastructure located outside Vietnam (such as the United States, the European Union, or Singapore) through the providers listed above. We apply transport encryption (HTTPS/TLS), per-owner access controls (Row-Level Security), and one-way hashing (SHA-256 with a server-side salt) for IP addresses and emails used in rate limiting.",
        retentionTitle: "Data retention windows",
        retentionIntroPrefix: "The automated cleanup job (",
        retentionIntroSuffix: ") deletes data on the following fixed schedules:",
        retentionWindows: {
          rateLimitsWindow: "2 days:",
          rateLimitsBefore: "Request rate-limit logs (",
          rateLimitsAfter: ", stored as hashes only).",
          flightsWindow: "7 days:",
          flightsBefore: "Temporary flight observation data (",
          flightsAfter: ").",
          alertsWindow: "30 days:",
          alertsBefore: "Unconfirmed or unsubscribed price alerts (",
          alertsAfter: ").",
          eventsWindow: "90 days:",
          eventsBefore: "Anonymous product usage events (",
          eventsMiddle: ") and data scan logs (",
          eventsAfter: ").",
          deliveriesWindow: "180 days:",
          deliveriesBefore: "Notification delivery logs (",
          deliveriesMiddle: ") and completed account deletion requests (",
          deliveriesAfter: ").",
        },
        aiDisclaimerTitle: "AI explanation disclaimer",
        aiDisclaimerBody: "AI-assisted deal summaries or explanations are provided for informational reference only based on observed data recorded at generation time; they are not travel advice, financial advice, or a guarantee of ticket price or seat availability. When data is insufficient, the system displays a deterministic summary from observed metrics.",
        dataRightsTitle: "Your data rights",
        dataRightsBody: "You can unsubscribe at any time via the link included in notification emails. When signed in, you can export all of your data or request permanent account deletion using the tool below.",
        contactTitle: "Contact",
        contactPrefix: "For any privacy or personal data inquiries, please contact our team by email at: ",
        contactPeriod: ".",
        termsLink: "View Terms of Service",
      },
      terms: {
        eyebrow: "Terms of Service",
        title: "Farely Terms of Service",
        updatedAt: "Last updated December 16, 2026",
        minAgeTitle: "Minimum age & legal capacity",
        minAgeBody: "Farely is intended only for users aged 16 and older (16+) with full legal capacity under applicable law (or valid consent from a legal guardian where required by local law). By creating an account or subscribing to price alerts, you confirm that you meet this minimum age requirement.",
        scopeTitle: "Scope of service",
        scopeBody: "Farely helps you discover, track, and compare flight fare data from transparent sources. It is not an airline, travel agency, or direct payment processor.",
        pricingTitle: "Pricing and availability",
        pricingBody: "Observed fares may change or sell out in real time. Users are responsible for verifying the final total price, baggage rules, and change/refund conditions on the provider's site before paying.",
        alertsTitle: "Alerts & price tracking",
        alertsBody: "The system sends alerts on a best-effort basis when a fare matches your criteria. Alerts do not constitute an airline seat hold or booking guarantee.",
        acceptableUseTitle: "Acceptable use",
        acceptableUseBody: "Do not scrape or abuse the system, bypass rate limits, or interfere with service data without authorization.",
        thirdPartyLinksTitle: "Third-party links",
        thirdPartyLinksBody: "Providers are responsible for their own payment policies and terms of service. Farely only links to vetted partners or search tools.",
        affiliateDisclosureTitle: "Affiliate commission disclosure & unbiased ranking",
        affiliateDisclosureBody: "Certain labeled booking or partner links on Farely are affiliate links. Farely may earn a commission from partners when you complete a booking through these links, at no extra cost to you. Data-truth principle: Farely enforces 0% affiliate commission bias in Deal Score and deal rankings — partner commissions never influence Deal Score, confidence levels, or deal placement.",
        supportTitle: "Support",
        supportPrefix: "For questions or support requests, please contact us at: ",
        supportPeriod: ".",
        privacyLink: "View Privacy Policy",
      },
    },
    dealDetail: {
      notFoundTitle: "Deal not found",
      backToDeals: "Back to deals",
      flightPrefix: "Flight",
      toConnector: "to",
      shareAction: "Share",
      saveAction: "Save",
      savedAction: "Saved",
      directFlight: "Direct",
      stopsSuffix: "stop(s)",
      roundTripAdult: "Round-trip · 1 adult",
      oneWayAdult: "One-way · 1 adult",
      calendar90d: "90-day fare calendar",
      tripAdvisorCta: "Trip Budget Advisor",
      travelCalendarCta: "Travel Calendar",
      heroFlightAltSuffix: "Flight",
      heroDirectBadge: "Direct flight",
      heroStopsSuffix: "stop(s)",
      operatedBy: "Operated by",
      cabinEconomy: "Economy class",
      roundTrip: "Round-trip",
      oneWay: "One-way",
      cheaperAltTitle: "Cheaper option for this route",
      cheaperAltLowerPrefix: "Lower by",
      cheaperAltCta: "View deal",
      amenitiesTitle: "Flight amenities",
      carryOn7kg: "7kg carry-on baggage",
      durationPrefix: "Duration",
      instantConfirm: "Instant ticket confirmation",
      itineraryTitle: "Itinerary details",
      sameDayArrival: "Same-day arrival",
      matchedPromosTitle: "Applicable promotions",
      matchedPromosSubtitle:
        "Only active, source-cited offers meeting the minimum fare condition are shown.",
      estimatedSavingPrefix: "Estimated saving",
      validUntilPrefix: "Valid until",
      minFarePrefix: "Minimum fare",
      sourcePrefix: "Source:",
      userPromoTitle: "Apply your bank card or promo code",
      userPromoBadgeSuffix: "User-entered",
      userPromoSubtitle:
        "Test a fixed VND or capped percentage rule with a minimum fare without altering the observed fare.",
      userPromoReset: "Clear promo",
      userPromoLabelField: "Card / promo label",
      userPromoLabelPlaceholder: "e.g. VIB Card / Voucher",
      userPromoKindField: "Discount type",
      userPromoKindFixed: "Fixed amount (VND)",
      userPromoKindPercent: "Percentage (with cap)",
      userPromoAmountPercentField: "Discount (%)",
      userPromoAmountFixedField: "Discount amount (VND)",
      userPromoAmountPercentPlaceholder: "e.g. 15",
      userPromoAmountFixedPlaceholder: "e.g. 300000",
      userPromoCapField: "Max discount (VND)",
      userPromoCapPlaceholder: "No cap",
      userPromoMinFareField: "Minimum fare (VND)",
      userPromoObservedFareLabel: "Observed base fare (unchanged)",
      userPromoSavingLabel: "Estimated user-promo saving",
      userPromoAdjustedTotalLabel: "Adjusted true cost after user promo",
      budgetTitlePrefix: "Total trip budget estimator",
      nightsLabel: "nights",
      daysLabel: "days",
      budgetSubtitlePrefix:
        "Separates observed flight fare from destination cost assumptions in",
      budgetReset: "Reset to reference",
      observedFlightTitle: "Observed flight fare",
      observedFlightBadge: "Observed fact",
      observedFlightNotePrefix: "Fare data for route",
      observedFlightNoteTravelers: "traveler(s)",
      observedFlightNoteSuffix: "unchanged by destination assumptions.",
      unknownLabel: "Unknown",
      nightsInputLabel: "Length of stay (nights)",
      decreaseNightsAria: "Decrease nights",
      increaseNightsAria: "Increase nights",
      travelersInputLabel: "Travelers",
      decreaseTravelersAria: "Decrease travelers",
      increaseTravelersAria: "Increase travelers",
      accommodationField: "Accommodation / night (VND)",
      mealsTransportField: "Meals & local transport / day (VND)",
      visaFeeField: "Visa / entry fee / traveler (VND)",
      insuranceField: "Travel insurance / traveler (VND)",
      assumptionPlaceholder: "Unknown — enter estimate",
      contingencyField: "Contingency buffer (%)",
      epistemicBadges: {
        OBSERVED_FLIGHT: "Observed flight",
        USER_ADJUSTED: "User-adjusted",
        UNKNOWN: "Unknown",
        ASSUMED_REFERENCE: "Assumed reference",
      },
      budgetCategoryLabels: {
        flight: "Observed flight fare",
        lodging: "Accommodation (hotel)",
        daily_living: "Meals & local transport",
        visa_entry: "Visa / entry fee",
        insurance: "Travel insurance",
        contingency: "Contingency buffer",
      },
      budgetAssumptionNote:
        "Destination costs are assumed reference estimates kept separate from observed flight fares.",
      budgetEpistemicDisclaimer:
        "Flight fares reflect the latest observed deal price; lodging, meals, visa, insurance, and contingency items are assumed references for budget comparison.",
      summaryFlightLabel: "Observed flight fare",
      summaryDestinationPrefix: "Assumed destination costs",
      summaryTotalPrefix: "Estimated total trip budget",
      insufficientData: "Insufficient data",
      hotelTitlePrefix: "Stay estimate by room tier",
      roomsLabel: "room(s)",
      hotelSubtitlePrefix: "Reference for",
      hotelEpistemicBadgeText: "Assumed reference · Non-live",
      hotelSeasons: {
        flight_date: "By flight date",
        low: "Low season",
        shoulder: "Shoulder",
        peak: "Peak",
      },
      hotelSeasonLabels: {
        low: "Low season (-15%)",
        shoulder: "Shoulder season (0%)",
        peak: "Peak season (+25%)",
      },
      hotelRoomsAssumptionPrefix: "Assumed",
      hotelRoomsAssumptionSuffix: "(max 2 guests/room).",
      hotelTierLabels: {
        budget: "Budget / Hostel",
        three_star: "3-star hotel (Balanced)",
        four_star: "4-star hotel (Comfort)",
        overnight_transit: "Overnight transit (1 night)",
      },
      hotelTierDescriptions: {
        budget: "Clean basic room or hostel, ideal for minimizing accommodation spend.",
        three_star: "3-star hotel balancing cost, location, and everyday comfort.",
        four_star: "4-star hotel with upgraded amenities, suited for leisure or family trips.",
        overnight_transit: "1-night rest near the airport or transit hub for long layovers.",
      },
      hotelTierAssumptionLabel: "Assumed reference · Not live room inventory",
      hotelBalancedBadge: "Balanced",
      hotelPerNightSuffix: "/ night",
      hotelTransitSingleNightPrefix: "1 transit night:",
      hotelTotalPrefix: "Total",
      hotelTransitTitle: "Overnight-transit hotel guidance",
      transitStatuses: {
        RECOMMENDED: "Transit hotel recommended",
        CHECK_LAYOVER: "Check layover hours",
        NOT_NEEDED: "Transit hotel not needed",
      },
      overnightTransitReasons: {
        RECOMMENDED: "Long layover — consider budgeting 1 overnight transit hotel night.",
        CHECK_LAYOVER: "This itinerary has a stopover; verify actual layover hours.",
        NOT_NEEDED: "Direct flight — no overnight transit hotel stay required.",
      },
      overnightTransitGuidances: {
        RECOMMENDED:
          "Check transit-visa requirements if leaving the airside transit zone to check into an airport hotel.",
        CHECK_LAYOVER:
          "If the connection is overnight or >= 8 hours, consider adding 1 transit hotel night to your total budget.",
        NOT_NEEDED:
          "Transit hotel pricing is shown only as a reference if you book separate connecting legs.",
      },
      hotelTransitCostPrefix: "Reference 1-night transit cost:",
      hotelAssumptionNote:
        "Room rates are calculated from assumed reference baselines and seasonal multipliers.",
      nonLiveHotelDisclosure:
        "Hotel rates below are reference assumptions for budget planning, not live room availability or real-time booking prices.",
      visaTitle: "Visa & transit rules (Vietnamese passport)",
      visaDestinationPrefix: "Destination:",
      visaStatuses: {
        DOMESTIC: "Domestic",
        VISA_EXEMPT: "Visa-exempt",
        EVISA_OR_CONDITIONAL: "E-visa / Conditional",
        VISA_REQUIRED: "Visa required",
        UNKNOWN: "Unknown",
      },
      visaStatusSummaries: {
        DOMESTIC: "Domestic Vietnam route — no visa required.",
        VISA_EXEMPT: "Short-term visa exemption available for Vietnamese passport holders (verify stay limit and passport validity).",
        EVISA_OR_CONDITIONAL: "E-visa or conditional visa exemption applies — verify eligibility before booking.",
        VISA_REQUIRED: "Visa required before departure for Vietnamese passport holders.",
        UNKNOWN: "Visa rules are not yet confirmed in the reference table — verify with official embassy/consulate sources.",
      },
      visaEntryNotesByStatus: {
        DOMESTIC: "Carry a valid national ID or passport for domestic flight check-in.",
        VISA_EXEMPT: "Prepare return/onward tickets and accommodation confirmation for border inspection.",
        EVISA_OR_CONDITIONAL: "Complete the e-visa application or verify conditional exemption criteria before departure.",
        VISA_REQUIRED: "Apply for a visa in advance through the official Embassy/Consulate or authorized visa center.",
        UNKNOWN: "Verify current entry requirements with the Embassy/Consulate or IATA Timatic before booking.",
      },
      visaMaxStayLabel: "Max stay:",
      visaMaxStayDaysPrefix: "Up to",
      visaDomesticUnlimited: "Unlimited (domestic)",
      visaPassportLabel: "Passport:",
      visaPassportValidityPrefix: "Valid >=",
      monthsUnit: "months",
      visaFeeSuffix: "fee",
      visaConnectionPrompt:
        "Check transit-visa risk by connection type:",
      connectionTypes: {
        DIRECT: "Direct",
        PROTECTED_LAYOVER: "Protected layover",
        SELF_TRANSFER: "Self-transfer",
        SEPARATE_TICKET: "Separate ticket",
      },
      transitWarningSelfTransfer:
        "Transit-visa warning for self-transfer / separate-ticket itinerary",
      transitWarningLayover: "Transit-visa note for layover",
      transitWarningSelfTransferDetail:
        "Self-transfer or separate-ticket itineraries usually require clearing immigration to collect baggage and re-check in; you may need a transit or entry visa for the layover country.",
      transitWarningLayoverDetail:
        "Check airside transit-visa rules at your layover airport, especially for terminal changes or long layovers.",
      transitChecklistHeading: "Check before booking:",
      transitChecklistItems: [
        "Confirm whether baggage is checked through or requires re-check at the transit hub.",
        "Verify airside transit-visa exemptions for Vietnamese passport holders at the layover airport.",
        "Ensure your passport meets minimum validity (typically >= 6 months) and keep onward tickets handy.",
      ],
      visaEpistemicDisclaimer:
        "Visa rules and reference fees are indicative guidance for Vietnamese passport holders. Please verify official requirements with the Embassy/Consulate or IATA Timatic before booking.",
      priceHistoryTitle: "Price history",
      priceHistorySubtitle:
        "Compares the current observed fare against the market's recent 30-day median.",
      priceHistoryEmpty:
        "Not enough independent sample cycles recorded for this route yet.",
      perPassenger: "/ passenger",
      discountPrefix: "Save",
      routeLabel: "Route",
      departDateLabel: "Departure",
      affiliateBadge: "Partner link",
      ctaAffiliate: "Check & book with partner",
      ctaGoogleFlights: "Check price on Google Flights",
      disclosureAffiliate:
        "Partner link: Farely may earn a commission from the partner when you complete a booking, at no extra cost to you.",
      disclosureNonAffiliate:
        "You will not be charged on this page. Farely redirects you to a verified fare comparison page.",
      baseFareLabel: "Base fare",
      taxesFeesLabel: "Taxes & airport fees",
      includedLabel: "Included",
      estimatedSavingLabel: "Estimated saving",
      totalPaymentLabel: "Total price",
      referenceSuffix: "(reference)",
      watchButton: "Watch for further price drops",
      evidenceHeading: "Deal qualification evidence",
      evidencePrinciple:
        'Farely principle: Airfares fluctuate by airline inventory bucket. Click "Check current price" to verify live seat availability and final price directly with the seller before paying.',
      mobileDiscountPrefix: "Save",
      mobileObservedFare: "Observed fare",
      mobileWatchAria: "Watch price changes",
      mobileCtaAffiliate: "Check this flight",
      mobileCtaDefault: "Check price",
    },
    hiddenCostAnalyzer: {
      title: "True Cost & 20kg Baggage Analyzer",
      subtitle:
        "Add a 20kg checked bag using carrier tariffs for a fair comparison with Vietnam Airlines",
      toggle20kgPrefix: "Add 20kg checked bag",
      legsRoundTrip: "2-leg round-trip",
      legsOneWay: "1 leg",
      fairComparisonTitle: "Fair comparison with 20kg checked baggage",
      internationalRoute: "International route",
      domesticRoute: "Domestic route",
      totalWith20kgPrefix: "Fare + 20kg total",
      directionRoundTrip: "round-trip",
      directionOneWay: "one-way",
      observedFareLabel: "Observed fare:",
      bag20kgPrefix: "20kg bag",
      legsUnit: "leg(s)",
      offLabel: "off",
      included23kg: "Included (23kg)",
      vnCarrierLabel: "Vietnam Airlines (VN · 23kg included)",
      vnZero20kgBadge: "0₫ for 20kg bag",
      vnReferenceFareLabel: "VN reference fare:",
      vnReferenceFareAria: "Vietnam Airlines reference fare",
      vnReferenceFarePlaceholder: "Enter VN fare (₫)",
      verdictCheaperPrefix: "With 20kg added,",
      verdictCheaperMiddle: "is still cheaper than VN by",
      verdictVnCheaperPrefix: "With 20kg added, Vietnam Airlines is cheaper by",
      verdictEqual: "Total cost with 20kg matches Vietnam Airlines",
      tariffSourceLabel: "Tariff source:",
      tariffUpdatedLabel: "Tariff updated:",
      referencePerLegPrefix: "Reference 20kg/leg",
      referencePerLegUpdatedPrefix: "updated",
      vnReferenceZeroNote: "Vietnam Airlines 0₫ (Economy Standard 23kg included).",
      knownSectionTitle: "1. Known costs",
      knownSectionBadge: "Observed from fare scan",
      observedBaseFareLabel: "Observed base fare",
      includedLabel: "Included",
      estimatedSectionTitle: "2. Possible extra costs",
      estimatedSectionBadge: "Estimated by carrier & fare class",
      userEstimatePrompt: "Add your own estimates:",
      userFields: {
        baggage: "Additional checked baggage",
        seat: "Seat selection",
        payment: "Payment fee",
      },
      unknownSectionTitle: "3. Unknown / unconfirmed",
      unknownSectionBadge: "Verify at checkout",
      feeCategories: {
        fare: "Base fare",
        taxes_fees: "Taxes & airport fees",
        checked_baggage: "Checked baggage",
        carry_on: "Carry-on baggage",
        seat_selection: "Seat selection",
        payment_fee: "Payment fee",
      },
      totalEstimatedLabel: "Estimated total",
      totalCostLabel: "Total cost",
      totalSubnote: "Excludes unconfirmed payment surcharges",
      originalObservedPrefix: "Observed base fare:",
      epistemicDisclaimer:
        "Baggage, seat selection, and payment fees may not be returned by the provider. Farely never assumes unknown fees are 0₫. Always verify your fare class (e.g. Economy Lite vs Classic) and checkout surcharges before completing booking.",
    },
    aiInsightPanel: {
      title: "AI Insight",
      subtitle: "Why is this deal cheap? Should you buy now?",
      reasonTitle: "Why the price dropped",
      riskLevelLabel: "Risk level:",
      riskLabels: {
        low: "Low",
        medium: "Medium",
        high: "High",
      },
      recommendationTitle: "AI Recommendation",
      recommendations: {
        buy_now: "BUY NOW",
        wait: "WAIT FOR BETTER PRICE",
        book_alternative: "FIND ALTERNATIVE",
      },
      savingScoreLabel: "Deal Score (AI Score)",
      scoreMinLabel: "Not worth it",
      scoreMaxLabel: "Excellent",
      expiresPrefix: "Deal expires in",
      seatsLeftPrefix: "Only",
      seatsLeftSuffix: "seats left",
    },
    watchModal: {
      closeAriaLabel: "Close",
      eyebrow: "Simple alert: Price below your threshold",
      dateWindowPrefix: "Date window:",
      oneWayBadge: "(One-way)",
      originLabel: "From",
      destinationLabel: "To",
      targetLabel: "Notify me when price is under (₫):",
      targetInputAriaLabel: "Price under (₫)",
      latestPricePrefix: "Latest:",
      discount5: "5% off",
      discount10: "10% off",
      discount15: "15% off",
      notifyViaLabel: "Notify via",
      channelEmail: "Email",
      channelEmailTelegram: "Email + Telegram",
      emailPlaceholder: "traveler@example.com",
      telegramAriaLabel: "Telegram Chat ID",
      telegramPlaceholder: "Telegram Chat ID (e.g. 123456789)",
      advancedToggle: "Advanced options (frequency, stops)",
      frequencyLabel: "Notification frequency",
      frequencyInstant: "When a matching scan is found",
      frequencyDaily: "Daily summary (once/day)",
      maxStopsLabel: "Maximum stops",
      maxStopsAny: "Any number of stops",
      maxStopsDirect: "Nonstop (0 stops)",
      maxStopsOne: "Up to 1 stop",
      noSpamNote: "No spam · One-tap unsubscribe",
      submittingButton: "Saving...",
      submitButton: "Start watching",
      successTitle: "Price alert saved",
      successNotifyPrefix: "Farely will notify",
      successRoutePrefix: "as soon as",
      successPricePrefix: "drops to ≤",
      successPriceSuffix: ".",
      validationInvalidEmail: "Please enter a valid email address.",
      validationSameAirport: "Departure and arrival airports must be different.",
      validationInvalidTarget: "Please enter a valid target price (≥ 100,000₫).",
      validationInvalidTelegram: "Telegram Chat ID must be a valid numeric ID (5–20 digits).",
      consentPrefix: "I confirm I am ",
      consentMiddle:
        " years or older, agree to receive price alerts via email/Telegram, and accept the ",
      consentAnd: " and ",
      privacyPolicyLink: "Privacy Policy",
      termsOfServiceLink: "Terms of Service",
      validationConsentRequired:
        "Please confirm you are 16 or older and agree to the Privacy Policy and Terms of Service before subscribing to alerts.",
      submitErrorFallback: "Unable to create price alert right now. Please try again.",
      submitExceptionFallback: "An error occurred while creating the price alert.",
      airports: {
        HAN: "Hanoi",
        SGN: "Ho Chi Minh City",
        DAD: "Da Nang",
        PQC: "Phu Quoc",
        CXR: "Nha Trang",
        HUI: "Hue",
        HPH: "Hai Phong",
        BKK: "Bangkok",
        SIN: "Singapore",
        ICN: "Seoul",
        TPE: "Taipei",
        KUL: "Kuala Lumpur",
        NRT: "Tokyo",
        HKG: "Hong Kong",
      },
    },
    tripAdvisor: {
      title: "Trip Advisor",
      subtitle:
        "Separates observed flight fares from assumed destination cost categories so you can compare trip budgets transparently.",
      originLabel: "Origin",
      originAriaLabel: "Origin",
      budgetLabel: "Budget (VND)",
      budgetAriaLabel: "Budget",
      daysLabel: "Days",
      daysAriaLabel: "Days",
      travelersLabel: "Travelers",
      travelersAriaLabel: "Travelers",
      seasonLabel: "Reference stay season (adjusts assumed room rates)",
      seasonAriaLabel: "Reference stay season",
      seasonOptions: {
        auto: "Auto by departure month",
        low: "Low season (-15%)",
        shoulder: "Shoulder season (0%)",
        peak: "Peak season (+25%)",
      },
      hotelTierLabel: "Hotel stay tier",
      hotelTierAriaLabel: "Hotel stay tier",
      hotelTierOptions: {
        budget: "Budget / Hostel",
        three_star: "3-star standard (Recommended)",
        four_star: "4-star comfort",
      },
      submitCta: "Find matching trips",
      savePlanCta: "Save plan",
      savePlanInvalidError:
        "Please enter a valid origin (2–10 alphanumeric chars), budget (> 0), days (1–30), and travelers (1–20) to save.",
      savePlanSuccessPrefix: "Saved plan",
      loadPlanSuccessPrefix: "Loaded plan",
      daysUnit: "days",
      nightsUnit: "nights",
      travelersUnit: "travelers",
      roomsUnit: "rooms",
      monthsUnit: "months",
      savedPlansAriaLabel: "Saved plans",
      savedPlansTitle: "Saved plans",
      savedPlansEmpty:
        'No saved plans yet. Click "Save plan" to store your current budget filter.',
      loadPlanCta: "Load",
      loadPlanAriaPrefix: "Load plan",
      removePlanCta: "Delete",
      removePlanAriaPrefix: "Delete plan",
      loadingText: "Loading trip recommendations…",
      loadErrorText: "Unable to load current deal data. Please try again later.",
      emptyPrefix: "No active deals from",
      emptyDefaultOrigin: "this origin",
      emptyMiddle: "within a budget of",
      emptySuffix: "Try increasing your budget or choosing another airport.",
      nonLiveHotelDisclosure:
        "Hotel rates below are reference assumptions for budget planning, not live room availability or real-time booking prices.",
      partialEstimateWarning:
        'Partial estimate: some destination categories lack reference data and remain marked as "Unknown" (never coerced to 0 VND).',
      observedFlightLabel: "Observed flight",
      destinationCostLabel: "Destination costs",
      estimatedTotalLabel: "Estimated total",
      breakdownTitle: "Cost breakdown",
      unknownAmountLabel: "Unknown",
      epistemicBadges: {
        OBSERVED_FLIGHT: "Observed fare",
        ASSUMED_REFERENCE: "Assumed reference",
        USER_ADJUSTED: "User adjusted",
        UNKNOWN: "Unknown",
      },
      budgetCategoryLabels: {
        flight: "Observed flight fare",
        lodging: "Accommodation (hotel)",
        daily_living: "Meals & local transport",
        visa_entry: "Visa / entry fee",
        insurance: "Travel insurance",
        contingency: "Contingency buffer",
      },
      hotelSectionTitle: "Reference accommodation tiers",
      hotelAssumedBadge: "Assumed · Not live room inventory",
      hotelSeasonLabels: {
        low: "Low season (-15%)",
        shoulder: "Shoulder season (0%)",
        peak: "Peak season (+25%)",
      },
      hotelTierLabels: {
        budget: "Budget",
        three_star: "3-star",
        four_star: "4-star",
        overnight_transit: "Overnight transit",
      },
      hotelPerNightSuffix: "/night/room",
      hotelTransitSingleNightPrefix: "1 transit night:",
      hotelTotalPrefix: "Total",
      overnightTransitPrefix: "Overnight transit:",
      overnightTransitNeededReason: "This itinerary has a stopover that may require an overnight stay.",
      overnightTransitNeededGuidance:
        "Consider budgeting 1 transit hotel night near the airport or verify transit rules before booking.",
      overnightTransitNotNeededReason: "Direct flight or no overnight transit stay required.",
      overnightTransitNotNeededGuidance:
        "No extra overnight transit hotel night needed in the baseline budget.",
      visaSectionTitle: "Visa & entry",
      visaStatusLabels: {
        DOMESTIC: "Domestic (no visa required)",
        VISA_EXEMPT: "Visa-exempt (short stay)",
        EVISA_OR_CONDITIONAL: "E-visa / Conditional exemption",
        VISA_REQUIRED: "Visa required",
        UNKNOWN: "Unknown",
      },
      visaUnknownFee: "Unknown fee",
      visaMaxStayLabel: "Max stay:",
      visaMaxStayDaysPrefix: "Up to",
      visaDomesticUnlimited: "Unlimited (domestic)",
      visaPassportLabel: "Passport:",
      visaPassportValidityPrefix: "Valid ≥",
      transitWarningSelfTransfer: "Transit visa warning (self-transfer / separate ticket)",
      transitWarningLayover: "Transit visa note (layover)",
      visaDisclaimerPrefix:
        "Visa rules and reference fees are indicative guidance for Vietnamese passport holders.",
      visaDisclaimerSuffix:
        "Please verify official requirements with the Embassy/Consulate or IATA Timatic before booking.",
      budgetAssumptionNote:
        "Destination costs are assumed reference estimates kept separate from observed flight fares.",
      hotelAssumptionNote:
        "Room rates are calculated from assumed reference baselines and seasonal multipliers.",
      epistemicDisclaimerNote:
        "Flight fares reflect the latest observed deal price; destination items are assumed references for budget comparison.",
      budgetRemainingLabel: "Remaining:",
      viewDealCta: "View deal & evidence",
      shareExportHint: "Reference summary (non-live):",
      copySummaryCta: "Copy summary",
      copiedSummaryCta: "Copied",
      downloadMdCta: "Download .md",
      downloadJsonCta: "Download JSON",
      copySummaryAriaPrefix: "Copy itinerary summary for",
      downloadMdAriaPrefix: "Download Markdown summary for",
      downloadJsonAriaPrefix: "Download JSON for",
      clipboardUnavailablePrefix: "Clipboard is unavailable for itinerary",
      clipboardUnavailableSuffix: "Please use Download .md or Download JSON.",
      copiedNoticePrefix: "Copied summary for itinerary",
      copiedNoticeSuffix: "(reference-only non-live data).",
      copyFailedPrefix: "Failed to copy summary for itinerary",
      copyFailedSuffix: "Please try downloading .md or .json.",
      downloadedNoticePrefix: "Downloaded",
    },
    routeCalendar: {
      heroBadge: "90-day observed fare calendar (fresh ≤ 48h)",
      titlePrefix: "Fare calendar",
      subtitle:
        "Each cell shows the lowest observed fare and data age. Only scans from the last 48 hours are shown.",
      originAriaLabel: "Departure airport",
      destinationAriaLabel: "Arrival airport",
      fromPrefix: "From:",
      toPrefix: "To:",
      directOnly: "Direct flights only",
      createAlertCta: "Create route alert",
      popularRoutesLabel: "Popular routes:",
      viewModeAriaLabel: "Fare calendar view",
      viewHeatmap: "90-day calendar",
      viewMatrix: "3–7 day matrix",
      lowestPrice90dLabel: "Lowest fare next 90 days",
      awaitingScan: "Awaiting fresh scan",
      departDatePrefix: "Departing",
      medianObservedLabel: "Median of observed days",
      observedDaysSuffix: "days with fresh data ≤ 48h",
      cheapestComboLabel: "Cheapest round-trip combo (3–7 days)",
      departShort: "Depart",
      returnShort: "Return",
      daysUnit: "days",
      medianComboLabel: "Median 3–7 day round-trip",
      freshCombosSuffix: "fresh combos ≤ 48h",
      heatmapScaleTitle: "Heatmap color scale",
      tierCheapest: "Lowest",
      tierLow: "Good price (≤P25)",
      tierTypical: "Typical",
      tierHigh: "High (>P75)",
      selectedDatePrefix: "Selected date:",
      updatedPrefix: "Updated",
      needsVerificationBadge: "Price verification needed",
      directFlight: "Direct",
      stopsSuffix: "stop(s)",
      estimatedTotalWith20kgLabel: "Estimated total with 20kg checked bag:",
      roundTripReturnPrefix: "Round-trip returning",
      oneWayLabel: "One-way",
      alertWhenCheaper: "Alert when cheaper",
      viewDetailsAndBook: "View details & book",
      roundTripTotalLabel: "Round-trip total:",
      outboundLegPrefix: "Outbound",
      returnLegPrefix: "Return",
      outboundDetailsCta: "Outbound details",
      returnDetailsCta: "Return details",
      loadingAriaLabel: "Loading route fare calendar...",
      daysWithFaresSuffix: "days with fares",
      weekdayHeaders: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      monthNames: [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
      ],
      cellAriaDatePrefix: "Date",
      cellAriaLowestFare: "lowest fare",
      cellAriaUpdated: "updated",
      cellAriaNoData: "no scan data yet",
      needsVerificationTitle: "Needs verification",
      matrixTitle: "Departure date × trip duration matrix (3–7 days)",
      matrixSubtitlePrefix: "Pairs fresh ≤ 48h outbound",
      matrixSubtitleAnd: "and return",
      matrixSubtitleSuffix: "fares. Cell freshness reflects the older leg.",
      validCombosSuffix: "valid combinations",
      matrixDepartureCol: "Departure",
      matrixDurationSuffix: "days",
      matrixOutboundFromPrefix: "From",
      matrixCellAriaDepart: "Depart",
      matrixCellAriaReturn: "return",
      matrixCellAriaTotal: "total",
      matrixCellAriaUpdated: "updated",
      matrixCellAriaNoPair: "no fresh fare pair",
      matrixReturnShortPrefix: "Ret",
      emptyTitlePrefix: "No fresh fares ≤ 48h for",
      emptyBody:
        "Farely hides observations older than 48 hours to avoid showing stale fares. Create a “Price under X” alert to get notified as soon as the next scan finds a good fare.",
      emptyCtaPrefix: "Set fare alert for",
      airportLabels: {
        HAN: "HAN — Hanoi",
        SGN: "SGN — Ho Chi Minh City",
        DAD: "DAD — Da Nang",
        PQC: "PQC — Phu Quoc",
        CXR: "CXR — Nha Trang",
        HUI: "HUI — Hue",
        HPH: "HPH — Hai Phong",
        BKK: "BKK — Bangkok",
        HKT: "HKT — Phuket",
        SIN: "SIN — Singapore",
        ICN: "ICN — Seoul",
        PUS: "PUS — Busan",
        TPE: "TPE — Taipei",
        KUL: "KUL — Kuala Lumpur",
        NRT: "NRT — Tokyo",
        HND: "HND — Tokyo (Haneda)",
        KIX: "KIX — Osaka",
        HKG: "HKG — Hong Kong",
        DXB: "DXB — Dubai",
        DOH: "DOH — Doha",
        LHR: "LHR — London",
        CDG: "CDG — Paris",
        FRA: "FRA — Frankfurt",
        AMS: "AMS — Amsterdam",
        SYD: "SYD — Sydney",
        MEL: "MEL — Melbourne",
        LAX: "LAX — Los Angeles",
        SFO: "SFO — San Francisco",
      },
    },
    travelCalendar: {
      heroBadge: "Travel Calendar & Vietnam Holidays",
      title: "Monthly & Vietnam Holiday Fare Calendar",
      subtitle:
        "Aggregates valid observed airfare data (up to 48 hours) by origin, destination, month, and major Vietnam holiday windows. Deal strength and data confidence are kept strictly separate.",
      freshnessRule: "Excludes expired data (>48h) and invalid fares",
      showingPrefix: "Showing",
      showingSuffix: "valid observations",
      staleFilteredPrefix: "Filtered",
      staleFilteredSuffix: "stale fares",
      filtersAriaLabel: "Travel calendar filters",
      originLabel: "Origin",
      originAriaLabel: "Origin",
      allOriginsOption: "All departure airports",
      maxBudgetLabel: "Max budget",
      maxBudgetAriaLabel: "Max budget",
      budgetOptions: {
        unlimited: "Unlimited budget",
        under2m: "Under 2,000,000₫",
        under3_5m: "Under 3,500,000₫",
        under5m: "Under 5,000,000₫",
        under10m: "Under 10,000,000₫",
      },
      include20kgLabel: "Include 20kg checked bag",
      onlyConfidentLabel: "Confidence ≥ 50 only",
      confidenceHigh: "High confidence",
      confidenceMedium: "Medium confidence",
      confidenceLow: "Low sample / Needs verification",
      freshnessUnknown: "Freshness unknown",
      freshnessUnderOneHour: "Just updated (<1h)",
      freshnessHoursPrefix: "Observed",
      freshnessHoursSuffix: "h ago",
      bestWindowsTitle: "Best-Value Windows (Ranked by value & confidence)",
      bestWindowsEmpty:
        "No valid observations match the current filters. Try expanding your budget or selecting all departure airports.",
      kindHoliday: "Holiday",
      kindMonth: "Monthly",
      observationsUnit: "observations",
      dealStrengthPrefix: "Deal strength:",
      routeCalendarCtaPrefix: "Fare calendar",
      viewDealDetailCta: "View deal details",
      holidaysTitle: "Vietnam Holiday Windows",
      fromPricePrefix: "From",
      observedFaresUnit: "observed fares",
      viewRouteCta: "View route",
      detailsCta: "Details",
      holidayEmpty:
        "No valid observations (≤48h) for this holiday under the current filters.",
      holidayLabels: {
        "giang-sinh-2026": {
          name: "Christmas & Year-End 2026",
          description: "Christmas 2026 weekend holiday window.",
        },
        "tet-duong-lich-2027": {
          name: "New Year 2027",
          description: "2027 New Year holiday window.",
        },
        "tet-nguyen-dan-2027": {
          name: "Tet Holiday 2027 (Lunar New Year)",
          description: "Peak Lunar New Year window (1st day of Tet: 06/02/2027).",
        },
        "gio-to-hung-vuong-2027": {
          name: "Hung Kings' Commemoration 2027",
          description: "Hung Kings' Commemoration holiday (10th day of 3rd lunar month).",
        },
        "thong-nhat-lao-dong-2027": {
          name: "Reunification & Labor Day 2027",
          description: "Reunification Day (Apr 30) & International Workers' Day (May 1).",
        },
        "he-2027": {
          name: "Summer 2027 Peak Travel",
          description: "Family summer travel season and extended breaks.",
        },
        "quoc-khanh-2027": {
          name: "National Day 2027 (Sep 2)",
          description: "Vietnam National Day holiday window (Sep 2).",
        },
      },
      monthsTitle: "Summary by Departure Month",
      monthsEmpty: "No monthly data matches the current filters.",
      destinationsUnit: "destinations",
      medianPrefix: "Median",
      lowestPrefix: "Lowest",
      directFlight: "Direct flights",
      connectingFlight: "Connecting flights",
      samplesUnit: "samples",
      calendar90dCta: "90-day calendar",
      viewDealShortCta: "View deal",
      monthNames: [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
      ],
    },
    metricsDashboard: {
      heroBadge: "Product Conversion Funnel (Single Page)",
      title: "Journey Metrics: Search → View → Book → Create Alert",
      subtitlePrefix: "Anonymous event telemetry via",
      subtitleMiddle: "(no email, raw IP, or PII stored). Total events recorded in this device session:",
      subtitleSuffix: ".",
      refreshCta: "Refresh metrics",
      funnelSteps: {
        search: {
          label: "1. Search & filter flights",
          description: "Route searches and date/budget filters across Search, Calendar & Explore",
        },
        view: {
          label: "2. View fare details",
          description: "Flight detail views with true total cost breakdown",
        },
        booking_click: {
          label: "3. Click to book / verify",
          description: "Outbound clicks to booking partners or Google Flights",
        },
        alert_create: {
          label: "4. Create price alert",
          description: "Price alerts created for target fares via Email / Telegram",
        },
      },
      funnelPrevStepPrefix: "Prev step:",
      funnelTopOfFunnel: "Top of funnel",
      decisionAriaLabel: "Decision time",
      decisionMedianTitle: "Median decision time",
      decisionMedianDesc:
        "Median time from viewing fare details to clicking book or verify.",
      decisionAverageTitle: "Average decision time",
      decisionAverageDesc:
        "Mean duration across valid paired sessions (outliers excluded).",
      decisionSamplesTitle: "Valid paired samples",
      decisionSamplesDesc:
        "Total view → book/verify event pairs matched by anonymous opportunity ID.",
      qualifiedSavingsAriaLabel: "Qualified Savings Opportunity",
      qualifiedSavingsTitle: "Qualified Savings Opportunity",
      qualifiedRateSuffix: "qualified",
      noObservedData: "No observed data yet",
      qualifiedCountTitle: "Qualified deals (Live verified)",
      qualifiedCountDescPrefix: "Includes only fresh",
      qualifiedCountDescMiddle: "/",
      qualifiedCountDescSuffix: "fares with confidence ≥ 60% and a valid baseline.",
      qualifiedTotalTitle: "Total qualified savings (VND)",
      qualifiedTotalDesc:
        "Total savings vs. baseline across qualified deals (strictly separated from indicative fares).",
      qualifiedMedianTitle: "Median savings / deal (VND)",
      qualifiedMedianDesc: "Median VND savings per qualified opportunity.",
      qualifiedBadgePrefix: "Qualified:",
      indicativeExcludedPrefix: "Indicative / Excluded:",
      indicativeExcludedSuffix: "excluded from qualified total",
      dealUnit: "deals",
      reasonIndicativeLabel: "Indicative/Unverified:",
      reasonStaleLabel: "Stale:",
      reasonSuspiciousLabel: "Suspicious baseline:",
      reasonLowConfidenceLabel: "Low confidence:",
      webVitalsAriaLabel: "Core Web Vitals p75",
      webVitalsTitle: "Real-User Performance (Core Web Vitals p75)",
      webVitalStatus: {
        pass: "Passing",
        warn: "Needs attention",
        insufficient_data: "Insufficient data",
      },
      targetPrefix: "Target:",
      samplesUnit: "samples",
      productionHealthAriaLabel: "System health and route freshness",
      productionHealthTitle: "System Health & Route Data Freshness",
      healthStatus: {
        GREEN: "GREEN — Healthy",
        AMBER: "AMBER — Watch",
        RED: "RED — Insufficient / Degraded",
      },
      capabilityLabels: {
        SERVICE_AVAILABILITY: "Service availability",
        OBSERVED_OPPORTUNITY_HEALTH: "Observed opportunities",
        LIVE_VERIFY_HEALTH: "Live verification",
        DATA_FRESHNESS: "Data freshness",
        ROUTE_COVERAGE: "Route coverage",
        WATCH_HEALTH: "Price watch",
        NOTIFICATION_HEALTH: "Notifications",
      },
      routeFreshnessTitle: "Per-route freshness (route-isolated)",
      freshnessFreshLabel: "Fresh:",
      freshnessDegradedLabel: "Degraded:",
      freshnessStaleLabel: "Stale:",
      freshnessNeverAttemptedLabel: "Never attempted:",
      routeFreshnessEmpty: "No route observations recorded in this device session yet.",
      minutesAgoSuffix: "min ago",
      noSuccessYet: "No successful run yet",
      b2bExportAriaLabel: "Export B2B Route Intelligence",
      b2bExportTitle: "Export B2B Route Intelligence (PII-Free)",
      b2bSummaryPrefix: "Aggregated by route from current fare observations:",
      b2bRoutesUnit: "routes",
      b2bSamplesUnit: "valid fare samples (VND, no PII, no commission bias).",
      b2bDownloadJson: "Download JSON",
      b2bDownloadCsv: "Download CSV",
      topRoutesTitle: "Top Observed Routes",
      topRoutesEmptyPrefix: "No route-tagged events yet. Try opening",
      topRoutesEmptyLink: "HAN-SGN Fare Calendar",
      eventsUnit: "events",
      recentEventsTitle: "Recent Event Log (up to 15 events)",
      recentEventsEmpty: "No events recorded yet.",
    },
    tet2027: {
      heroBadge: "Tet Dinh Mui 2027 · Lunar New Year Day: 06/02/2027",
      title: "Tet 2027 Flight Fare Tracker (25/01 – 20/02/2027)",
      subtitlePrefix:
        "Tracks peak domestic routes for heading home and returning to work. Since most Tet travelers carry gifts and checked bags, Farely pre-calculates ",
      subtitleStrong: "the total cost including 20kg checked baggage",
      subtitleSuffix: " so you can compare Vietjet and Vietnam Airlines fairly.",
      tabOutboundHome: "Heading Home (Pre-Tet: 25/01 – 06/02/2027)",
      tabReturnWork: "Returning to Work (Post-Tet: 08/02 – 20/02/2027)",
      loadErrorTitle: "Unable to load Tet 2027 fare data right now",
      loadErrorBody:
        "The connection to the observed fare source was interrupted. Please try again in a few minutes.",
      retryCta: "Retry",
      peakWindowLabel: "Peak travel window:",
      priorityScanBadge: "Tet Priority Scan",
      lowestBaseFareLabel: "Lowest base fare",
      totalWith20kgLabel: "Total w/ 20kg Tet baggage",
      updatedPrefix: "Updated ",
      updatedSuffix: "h ago",
      emptyFallbackPrefix:
        "Waiting for a fresh scan ≤ 48h for this Tet window. Set an alert below to get email/Telegram notifications as soon as airlines release fares under ",
      emptyFallbackSuffix: ".",
      viewCalendarCta: "View 90-day fare calendar",
      alertButtonPrefix: "Alert ≤ ",
      detailsCta: "Details →",
    },
    alertAction: {
      missingTokenError: "The link is missing a verification token.",
      confirmSuccess: "Your alert has been confirmed and is now active.",
      unsubscribeSuccess: "You have unsubscribed from this alert.",
      genericError: "Unable to process this link.",
      loadingTitle: "Processing…",
      successTitle: "Done",
      errorTitle: "Unable to process",
      loadingMessage: "Please wait a moment.",
      backHomeCta: "Back to home",
    },
    notFound: {
      code: "404",
      title: "Page not found",
      description: "This URL does not exist or has been moved to another location.",
      backHomeCta: "Back to home",
    },
    preferencesPanel: {
      title: "Flight search preferences",
      subtitleSignedIn: "Changes are saved on this device and synced to your account.",
      subtitleGuest: "Guests can still save preferences locally in this browser without signing in.",
      homeAirportLabel: "Default departure airport",
      homeAirports: {
        HAN: "HAN — Hanoi",
        SGN: "SGN — Ho Chi Minh City",
        DAD: "DAD — Da Nang",
        HPH: "HPH — Hai Phong",
      },
      budgetLabel: "Maximum budget (VND)",
      budgetCapPrefix: "Budget cap:",
      budgetReferenceSuffix: "reference",
      currencyLabel: "Reference currency",
      currencyNotePrefix:
        "Base fares are always priced in VND; foreign currencies are shown using fixed reference rates",
      maxStopsLabel: "Maximum stops",
      maxStopsOptions: {
        "0": "Nonstop (0 stops)",
        "1": "Up to 1 stop",
        "2": "Up to 2 stops",
      },
      favoriteRegionsLabel: "Favorite regions",
      regions: {
        domestic: "Domestic",
        asia: "Asia",
        europe: "Europe",
        oceania: "Oceania",
        americas: "Americas",
        middle_east: "Middle East",
        africa: "Africa",
      },
      allowSelfTransferTitle: "Allow self-transfer itineraries",
      allowSelfTransferDescription:
        "Separate-ticket itineraries may cost less, but you bear the risk if you miss a connection.",
      savingButton: "Saving...",
      saveButton: "Save preferences",
      statusSavedSynced: "Preferences saved on this device and synced to your account.",
      statusSavedLocalSyncFailed:
        "Preferences saved on this device (server sync is unavailable right now).",
      statusSavedGuest: "Preferences saved in this browser.",
    },
    dataRightsPanel: {
      title: "Export or delete account data",
      signInPrompt: "Sign in on the Account page to export your data or request account deletion.",
      exportButton: "Download my data",
      exportSuccess: "Data export file generated.",
      exportError: "Unable to export data right now.",
      deleteWarningPrefix: "Account deletion is permanent. Type",
      deleteWarningSuffix: "to confirm.",
      deleteConfirmationAriaLabel: "Confirm account deletion",
      deleteButton: "Permanently delete account",
      deleteSuccess: "Your account and associated data have been deleted.",
      deleteError: "Unable to delete account right now. Your data has not been marked as deleted.",
    },
    planTiersSummary: {
      sectionAriaLabel: "Free and Premium plan scope",
      title: "Free & Premium capability scope",
      subtitlePrefix: "The",
      subtitleMiddle: "tier retains full core opportunity discovery and allows up to",
      alertLimitUnit: "watch alerts",
      activeWatchCountPrefix: "using",
      commissionBiasPrefix: "Guaranteed",
      commissionBiasSuffix: "affiliate commission bias in Deal Score",
      retainsCoreBadge: "Retains core discovery",
      watchLimitLabel: "Watch limit:",
      unlimitedWatchAlerts: "Unlimited watch alerts",
      limitedWatchAlertsPrefix: "Up to",
      capabilityColumn: "Capability",
      coreBadge: "Core",
      capabilityEnabledLabel: "Included",
      capabilityDisabledLabel: "Not included",
      tierDescriptions: {
        free: "Core travel opportunity discovery, historical price context, and explicit risk warnings.",
        premium:
          "Extended multi-region matrix, unlimited watch alerts, and advanced trip intelligence with identical unbiased Deal Scores.",
      },
      capabilities: {
        core_deal_feed: "Core flight deal feed",
        price_history: "Historical price context",
        risk_warnings: "Self-transfer & separate-ticket risk warnings",
        true_cost_breakdown: "True total cost breakdown",
        deal_comparison: "Flight option comparison",
        basic_watch_alerts: "Basic price alerts (up to 5 alerts)",
        unlimited_watch_alerts: "Unlimited watch alerts",
        multi_region_matrix: "Multi-region watch matrix",
        advanced_trip_budget_optimizer: "Advanced trip budget optimizer",
        priority_price_forecasts: "Priority price forecasts",
        intelligence_exports: "Trip intelligence exports",
      },
    },
  },
};

export function isSupportedLocale(value: unknown): value is Locale {
  return value === "vi" || value === "en";
}

/**
 * Normalizes an arbitrary locale string (e.g. "en-US", "vi-VN", "fr") into a supported Locale.
 * Falls back to `fallback` (defaulting to "vi") when unsupported or empty.
 */
export function normalizeLocale(
  value: unknown,
  fallback: Locale = DEFAULT_LOCALE,
): Locale {
  if (typeof value !== "string") {
    return fallback;
  }
  const normalized = value.trim().toLowerCase();
  if (normalized === "vi" || normalized.startsWith("vi-")) {
    return "vi";
  }
  if (normalized === "en" || normalized.startsWith("en-")) {
    return "en";
  }
  return fallback;
}

export function getDictionary(locale: unknown): LocaleDictionary {
  return LOCALE_DICTIONARIES[normalizeLocale(locale, DEFAULT_LOCALE)];
}

export function getNextLocale(current: unknown): Locale {
  return normalizeLocale(current) === "vi" ? "en" : "vi";
}

function getDefaultStorage(): StorageLike | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function readStoredLocale(
  storage: StorageLike | undefined = getDefaultStorage(),
  fallback: Locale = DEFAULT_LOCALE,
): Locale {
  if (!storage) {
    return fallback;
  }
  try {
    const raw = storage.getItem(LOCALE_STORAGE_KEY);
    return normalizeLocale(raw, fallback);
  } catch {
    return fallback;
  }
}

export function persistLocale(
  locale: Locale,
  storage: StorageLike | undefined = getDefaultStorage(),
): Locale {
  const normalized = normalizeLocale(locale, DEFAULT_LOCALE);
  if (storage) {
    try {
      storage.setItem(LOCALE_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage quota or privacy mode write failures.
    }
  }
  if (typeof document !== "undefined" && document.documentElement) {
    document.documentElement.lang = normalized;
  }
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    try {
      window.dispatchEvent(
        new CustomEvent(LOCALE_CHANGE_EVENT, { detail: { locale: normalized } }),
      );
    } catch {
      // Ignore environments without CustomEvent support.
    }
  }
  return normalized;
}

export function syncDocumentLang(
  locale: unknown,
  doc: { documentElement?: { lang: string } | null } | undefined =
    typeof document === "undefined" ? undefined : document,
): Locale {
  const normalized = normalizeLocale(locale, DEFAULT_LOCALE);
  if (doc?.documentElement) {
    doc.documentElement.lang = normalized;
  }
  return normalized;
}

export function formatFreshnessLabel(
  minutes: number,
  locale: unknown = DEFAULT_LOCALE,
): string {
  const dict = getDictionary(locale);
  if (!Number.isFinite(minutes) || minutes < 0) {
    return dict.freshness.recent;
  }
  if (minutes < 60) {
    return dict.freshness.underOneHour;
  }
  const hours = Math.round(minutes / 60);
  return `${dict.freshness.hoursAgoPrefix} ${hours} ${dict.freshness.hoursAgoSuffix}`;
}
