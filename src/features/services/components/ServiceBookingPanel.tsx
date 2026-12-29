import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { QuantityStepper } from '../../../components/ecommerce/QuantityStepper';
import { AppText } from '../../../components/ui/AppText';
import { colors, radius, spacing } from '../../../design-system';
import type { PdpTheme } from '../../../design-system/pdpTheme';
import { usePricing } from '../../../app/providers/PricingProvider';
import type { Product } from '../../../services/types/product';
import type { CartMap } from '../../../services/types/cart';
import { fetchBookableStaff, fetchServiceSlots } from '../api/serviceBookingApi';
import type {
  ServiceAddOn,
  ServiceSessionSlot,
  ServiceSlot,
  ServiceSlotSelectionHold,
  ServiceStaffMember,
} from '../types/service';
import { roundDisplayAmount } from '../../../services/pricing/listingCurrencyDisplay';
import {
  addOnPriceInCad,
  computeEffectiveServiceDurationMinutes,
  computeServiceBookingTotal,
  getActiveServiceAddOns,
} from '../utils/serviceAddOns';
import {
  customerMustPickServiceLocation,
  resolveCustomerServiceLocation,
  SERVICE_LOCATION_CUSTOMER_LABELS,
} from '../utils/serviceLocationOptions';
import {
  formatServiceAmount,
  formatServicePriceLabel,
  getServiceDisplayPricing,
} from '../utils/serviceDisplayPricing';
import { appointmentSlotKeyFromHold, isServiceBookingInCart } from '../utils/serviceCartLine';
import {
  formatHours,
  formatDay,
  formatSeats,
  HOUR_STEP,
  earlyBirdSeats,
  hourLimits,
  isFixedDateService,
  isHourlyService,
  isOnlineService,
  timezoneLabel,
} from '../utils/serviceTypes';
import { formatWeeklyTimeLabel } from '../utils/weeklyHoursTimeOptions';
import { viewerDateTime, viewerTimezone } from '../utils/viewerTimezone';

/** A start time as shown, plus the provider's own date and time for the order. */
type ShownSlot = ServiceSlot & { provider?: { date: string; time: string } };
type ShownSession = ServiceSessionSlot & ShownSlot;

/** An online service has no place, so its times are shown in the buyer's timezone. */
function onBuyerClock<T extends ServiceSlot>(slot: T): T & ShownSlot {
  const start = viewerDateTime(slot.startsAt);
  const end = viewerDateTime(slot.endsAt);
  return {
    ...slot,
    provider: { date: slot.date, time: slot.time },
    date: start.date,
    time: start.time,
    endDate: end.date,
    endTime: end.time,
  };
}

const clock = formatWeeklyTimeLabel;

/** { day: "Sat, May 4, 2027", time: "10:00 AM to 1:00 PM" }, or both days when it ends on another one. */
function sessionLabel(session: ShownSession): { day: string; time: string } {
  const day = (key: string) => formatBookingDateLabel(key, true);
  return session.endDate && session.endDate !== session.date
    ? { day: `${day(session.date)}, ${clock(session.time)}`, time: `to ${day(session.endDate)}, ${clock(session.endTime ?? '')}` }
    : { day: day(session.date), time: `${clock(session.time)} to ${clock(session.endTime ?? '')}` };
}

export interface ServiceBookingPanelProps {
  service: Product;
  cart: CartMap;
  onAddToCart: (hold: ServiceSlotSelectionHold) => Promise<void>;
  /** When false, hides the price row (service detail header already shows pricing). */
  showPriceSummary?: boolean;
  theme?: PdpTheme;
  onBookingStateChange?: (state: ServiceBookingUiState) => void;
}

export type ServiceBookingUiState = {
  canSubmit: boolean;
  submitting: boolean;
  notice: string | null;
  addButtonLabel: string;
  /** The chosen time (or this service, when none is chosen) is in the cart. */
  inCart: boolean;
};

export type ServiceBookingPanelRef = {
  submitAddToCart: () => Promise<void>;
};

function groupSlotsByDate(slots: ShownSlot[]): Record<string, ShownSlot[]> {
  return slots.reduce<Record<string, ShownSlot[]>>((acc, slot) => {
    if (!acc[slot.date]) {
      acc[slot.date] = [];
    }
    acc[slot.date].push(slot);
    return acc;
  }, {});
}

/** "2027-01" as "Jan 2027". */
function formatBookingMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  return new Intl.DateTimeFormat('en-CA', { month: 'short', year: 'numeric' }).format(
    new Date(year, month - 1, 1),
  );
}

function formatBookingDateLabel(dateKey: string, withYear = false): string {
  const parts = dateKey.split('-').map((part) => Number(part));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return dateKey;
  }
  const [year, month, day] = parts;
  const date = new Date(year, month - 1, day);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(withYear ? { year: 'numeric' as const } : {}),
  }).format(date);
}

function formatAddOnPillLabel(
  addon: ServiceAddOn,
  service: Product,
  currencyLabel: string,
  conversionRate: number,
): string {
  const name = String(addon.name || 'Add-on').trim();
  const rate = conversionRate || 1;
  const viewer = { currency: currencyLabel, currencyRate: rate };
  const display = roundDisplayAmount(addOnPriceInCad(addon.price, service, viewer) * rate, currencyLabel);
  const extras: string[] = [];
  if (display > 0) {
    extras.push(`+${currencyLabel} ${formatServiceAmount(display)}`);
  }
  const minutes = Math.max(0, parseInt(String(addon.extraMinutes), 10) || 0);
  if (minutes > 0 && !isFixedDateService(service)) {
    extras.push(`+${minutes} min`);
  }
  return extras.length ? `${name} · ${extras.join(' · ')}` : name;
}

function getSelectionChipStyles(theme: PdpTheme | undefined, selected: boolean): ViewStyle[] {
  return [
    styles.chip,
    {
      backgroundColor: selected
        ? theme?.pillSelectedBg ?? colors.primary
        : theme?.surface ?? colors.surface,
      borderColor: selected
        ? theme?.pillSelectedBg ?? colors.primary
        : theme?.pillBorder ?? colors.borderForm,
    },
  ];
}

function getSelectionChipLabelStyle(theme: PdpTheme | undefined, selected: boolean): TextStyle {
  return {
    color: selected
      ? theme?.pillSelectedText ?? colors.textInverse
      : theme?.pillText ?? colors.textPrimary,
    fontWeight: selected ? '600' : '500',
  };
}

export const ServiceBookingPanel = forwardRef<ServiceBookingPanelRef, ServiceBookingPanelProps>(
  function ServiceBookingPanel(
    { service, cart, onAddToCart, showPriceSummary = true, theme, onBookingStateChange },
    ref,
  ) {
  const { userInfo } = usePricing();
  const sellerId = service.seller?._id;
  const productId = service._id;
  const priceType = service.serviceDetails?.priceType || 'fixed';
  const configuredLocation = service.serviceDetails?.serviceLocation || 'at_salon';
  const hourly = isHourlyService(service);
  const fixedDates = isFixedDateService(service);
  const online = isOnlineService(service);
  const buyerTimezone = online ? viewerTimezone() : '';
  const { min: minHours, max: maxHours } = hourLimits(service);
  const availableAddOns = useMemo(() => getActiveServiceAddOns(service), [service]);
  const displayPricing = getServiceDisplayPricing(service, userInfo);

  const [customerLocationChoice, setCustomerLocationChoice] = useState('');
  const [selectedAddOnIds, setSelectedAddOnIds] = useState<string[]>([]);
  const [staffOptions, setStaffOptions] = useState<ServiceStaffMember[]>([]);
  const [usesStaff, setUsesStaff] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [loadingStaff, setLoadingStaff] = useState(true);
  const [slots, setSlots] = useState<ShownSlot[]>([]);
  const [sessions, setSessions] = useState<ShownSession[]>([]);
  const [selectedSession, setSelectedSession] = useState<ShownSession | null>(null);
  const [hours, setHours] = useState(minHours);
  const [places, setPlaces] = useState(1);
  const slotsRequest = useRef(0);
  const [timezone, setTimezone] = useState('UTC');
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<ShownSlot | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setCustomerLocationChoice('');
    setSelectedAddOnIds([]);
    setSelectedStaffId('');
    setSelectedDate(null);
    setSelectedSlot(null);
    setSelectedSession(null);
    setHours(minHours);
    setPlaces(1);
    setNotice(null);
  }, [productId, minHours]);

  useEffect(() => {
    if (configuredLocation === 'at_salon') {
      setCustomerLocationChoice('at_salon');
    } else if (configuredLocation === 'mobile') {
      setCustomerLocationChoice('mobile');
    } else {
      setCustomerLocationChoice('');
    }
  }, [configuredLocation, productId]);

  const resolvedFulfillment = resolveCustomerServiceLocation(
    configuredLocation,
    customerLocationChoice,
  );

  const pricing = useMemo(
    () => computeServiceBookingTotal(service, selectedAddOnIds, userInfo, hours),
    [service, selectedAddOnIds, userInfo, hours],
  );

  const show = (cad: number) =>
    roundDisplayAmount(cad * (displayPricing.conversionRate || 1), displayPricing.currencyLabel);
  const earlyBird = selectedSession?.earlyBird;
  const earlySeats = earlyBirdSeats(earlyBird, places);
  const earlyUnit =
    earlyBird && earlySeats ? show(pricing.base * earlyBird.factor + pricing.addOnTotal) : 0;
  const displayTotal = roundDisplayAmount(
    earlyUnit * earlySeats + show(pricing.total) * (places - earlySeats),
    displayPricing.currencyLabel,
  );
  const locationReady =
    !customerMustPickServiceLocation(configuredLocation) || Boolean(resolvedFulfillment);

  useEffect(() => {
    // The seller runs a set date themselves, so there is nobody to choose.
    if (!sellerId || !productId || fixedDates) {
      setUsesStaff(false);
      setLoadingStaff(false);
      return;
    }
    let cancelled = false;
    setLoadingStaff(true);
    void fetchBookableStaff({ sellerId, productId })
      .then((data) => {
        if (cancelled) {
          return;
        }
        const staff = data.staff ?? [];
        setStaffOptions(staff);
        setUsesStaff(Boolean(data.usesStaff) || staff.length > 0);
        if (staff.length === 1 && staff[0]._id) {
          setSelectedStaffId(String(staff[0]._id));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStaffOptions([]);
          setUsesStaff(false);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingStaff(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [sellerId, productId, fixedDates]);

  // Add-ons don't change set dates, so choosing one must not reload them.
  const slotAddOnKey = fixedDates ? '' : selectedAddOnIds.join(',');

  const loadSlots = useCallback(async () => {
    // The free times are the same wherever the service happens, so they show before a place is chosen.
    if (!sellerId || !productId || loadingStaff) {
      return;
    }
    if (usesStaff && !selectedStaffId) {
      setSlots([]);
      return;
    }
    // Hours can change faster than the answers arrive: only the latest request counts.
    const request = ++slotsRequest.current;
    const isLatest = () => request === slotsRequest.current;
    setLoadingSlots(true);
    try {
      const data = await fetchServiceSlots({
        sellerId,
        productId,
        staffId: usesStaff ? selectedStaffId : undefined,
        addOnIds: slotAddOnKey ? slotAddOnKey.split(',') : [],
        hours: hourly ? hours : undefined,
      });
      if (!isLatest()) {
        return;
      }
      const nextSlots = data.slots ?? [];
      const nextSessions = data.sessions ?? [];
      setSlots(online ? nextSlots.map(onBuyerClock) : nextSlots);
      setSessions(online ? nextSessions.map(onBuyerClock) : nextSessions);
      setTimezone(data.timezone ?? 'UTC');
    } catch {
      if (!isLatest()) {
        return;
      }
      setSlots([]);
      setNotice('Could not load available times. Try again.');
    } finally {
      if (isLatest()) {
        setLoadingSlots(false);
      }
    }
  }, [
    sellerId,
    productId,
    loadingStaff,
    usesStaff,
    selectedStaffId,
    slotAddOnKey,
    hourly,
    hours,
    online,
    buyerTimezone,
  ]);

  useEffect(() => {
    void loadSlots();
  }, [loadSlots]);

  const slotsByDate = useMemo(() => groupSlotsByDate(slots), [slots]);
  const availableDates = useMemo(() => Object.keys(slotsByDate).sort(), [slotsByDate]);
  const availableMonths = useMemo(
    () => [...new Set(availableDates.map((date) => date.slice(0, 7)))],
    [availableDates],
  );
  const [pickedMonth, setPickedMonth] = useState<string | null>(null);
  const shownMonth =
    pickedMonth && availableMonths.includes(pickedMonth) ? pickedMonth : availableMonths[0];

  // Nothing to think about when there is one date left; for appointments the first free day opens.
  useEffect(() => {
    const open = sessions.filter((session) => session.placesLeft > 0);
    if (fixedDates && open.length === 1) {
      setSelectedSession((picked) => picked ?? open[0]);
    }
  }, [fixedDates, sessions]);
  useEffect(() => {
    if (!fixedDates && availableDates.length) {
      setSelectedDate((picked) => picked ?? availableDates[0]);
    }
  }, [fixedDates, availableDates]);
  // What was missing has been chosen.
  useEffect(() => {
    setNotice(null);
  }, [customerLocationChoice, selectedStaffId, selectedDate, selectedSlot, selectedSession]);

  const buildSelection = (): ServiceSlotSelectionHold | null => {
    if (!locationReady) {
      setNotice('Choose where you need the service.');
      return null;
    }
    if (usesStaff && !selectedStaffId) {
      setNotice('Choose a team member.');
      return null;
    }
    const chosen = fixedDates ? selectedSession : selectedSlot;
    if (!chosen) {
      setNotice(fixedDates ? 'Choose a date.' : 'Choose a time.');
      return null;
    }
    const staffMember = staffOptions.find((s) => String(s._id) === selectedStaffId);
    const durationMinutes = computeEffectiveServiceDurationMinutes(
      service,
      pricing.addOnExtraMinutes,
      hours,
    );
    return {
      startsAt: chosen.startsAt,
      endsAt: chosen.endsAt,
      staffId: usesStaff ? selectedStaffId : null,
      serviceFulfillment: resolvedFulfillment,
      ...(hourly ? { hours } : {}),
      ...(fixedDates && selectedSession
        ? {
            sessionId: selectedSession.sessionId,
            places,
            placesLeft: selectedSession.placesLeft,
            earlyBird: selectedSession.earlyBird,
          }
        : {}),
      selectedAddOns: pricing.selectedAddOns,
      priceSnapshot: {
        amount: pricing.total,
        baseAmount: pricing.base,
        addOnsAmount: pricing.addOnTotal,
        addOnExtraMinutes: pricing.addOnExtraMinutes,
        durationMinutes,
        currency: service.currency || 'CAD',
      },
      display: {
        date: (chosen.provider ?? chosen).date,
        time: (chosen.provider ?? chosen).time,
        timezone,
        staffName: staffMember?.displayName,
      },
    };
  };

  const blockDuplicate = (selection: ServiceSlotSelectionHold): boolean => {
    if (isServiceBookingInCart(cart, productId, appointmentSlotKeyFromHold(selection, service))) {
      setNotice(
        fixedDates
          ? 'This date is already in your cart. Change the seats there.'
          : 'This appointment is already in your cart.',
      );
      return true;
    }
    return false;
  };

  const handleAdd = async () => {
    const selection = buildSelection();
    if (!selection || blockDuplicate(selection)) {
      return;
    }
    setSubmitting(true);
    setNotice(null);
    try {
      await onAddToCart(selection);
      // Both stay chosen: the button then leads to the cart.
      setPlaces(1);
      setNotice(fixedDates ? 'Added to cart.' : 'Appointment added to cart.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not add to cart.');
    } finally {
      setSubmitting(false);
    }
  };

  // Always pressable: with something missing it says what.
  const canSubmit = priceType !== 'custom_quote';

  const addButtonLabel = useMemo(() => {
    if (!locationReady && customerMustPickServiceLocation(configuredLocation)) {
      return 'Choose a Place';
    }
    if (usesStaff && !selectedStaffId) {
      return 'Choose a Team Member';
    }
    if (fixedDates) {
      return selectedSession ? 'Add to Cart' : 'Choose a Date';
    }
    if (!selectedDate) {
      return 'Choose a Date';
    }
    if (!selectedSlot) {
      return 'Choose a Time';
    }
    return 'Add to Cart';
  }, [
    configuredLocation,
    fixedDates,
    locationReady,
    selectedDate,
    selectedSession,
    selectedSlot,
    selectedStaffId,
    usesStaff,
  ]);

  // Like the product page: once it is in the cart, "View cart" takes the place of "Add to Cart".
  const chosen = fixedDates ? selectedSession : selectedSlot;
  const inCart = isServiceBookingInCart(
    cart,
    productId,
    chosen
      ? appointmentSlotKeyFromHold(
          {
            startsAt: chosen.startsAt,
            staffId: usesStaff ? selectedStaffId : null,
            sessionId: selectedSession?.sessionId,
          },
          service,
        )
      : null,
  );

  useEffect(() => {
    onBookingStateChange?.({
      inCart,
      canSubmit,
      submitting,
      notice,
      addButtonLabel,
    });
  }, [addButtonLabel, canSubmit, inCart, notice, onBookingStateChange, submitting]);

  const handleAddRef = useRef(handleAdd);
  handleAddRef.current = handleAdd;

  useImperativeHandle(
    ref,
    () => ({
      submitAddToCart: () => handleAddRef.current(),
    }),
    [],
  );

  const toggleAddOn = (id: string) => {
    setSelectedAddOnIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
    // Extra time changes which start times are free; a set date stays the same.
    if (fixedDates) {
      return;
    }
    setSelectedDate(null);
    setSelectedSlot(null);
  };

  const changeHours = (next: number) => {
    setHours(next);
    setSelectedSlot(null);
  };

  const sectionLabelStyle = useMemo(
    () => ({ color: theme?.textPrimary ?? colors.textPrimary }),
    [theme],
  );

  const renderChip = (key: string, label: string, selected: boolean, onPress: () => void) => (
    <Pressable
      key={key}
      onPress={onPress}
      style={getSelectionChipStyles(theme, selected)}
    >
      <AppText variant="bodySmall" style={getSelectionChipLabelStyle(theme, selected)}>
        {label}
      </AppText>
    </Pressable>
  );

  if (priceType === 'custom_quote') {
    return (
      <View
        style={[
          styles.quoteBox,
          {
            backgroundColor: theme?.surfaceMuted ?? colors.primarySoft,
            borderColor: theme?.border ?? colors.border,
          },
        ]}
      >
        <AppText variant="bodyMedium">Custom quote required</AppText>
        <AppText variant="bodySmall" color="textMuted">
          Contact the provider to discuss pricing before booking.
        </AppText>
      </View>
    );
  }

  const timesNote = (
    <AppText variant="bodySmall" color="textMuted">
      {online
        ? `Shown in your time (${timezoneLabel(buyerTimezone)}).`
        : `Shown in ${timezoneLabel(timezone)}, where the provider is.`}
    </AppText>
  );

  return (
    <View style={styles.bookingRoot}>
      <AppText variant="h3" style={sectionLabelStyle}>
        {fixedDates ? 'Book Your Seat' : 'Book an Appointment'}
      </AppText>
      {showPriceSummary ? (
        <AppText variant="bodyMedium" style={styles.priceLine}>
          {formatServicePriceLabel(displayPricing.currencyLabel, displayTotal, {
            prefix: displayPricing.pricePrefix,
          })}
        </AppText>
      ) : null}
      {online ? (
        <AppText variant="bodySmall" color="textMuted">
          Online. The provider emails you the link after you book.
        </AppText>
      ) : null}

      {hourly ? (
        <View style={styles.section}>
          <AppText variant="label" style={sectionLabelStyle}>
            How many hours?
          </AppText>
          <QuantityStepper
            value={hours}
            text={formatHours(hours)}
            name="hours"
            min={minHours}
            max={maxHours}
            onDecrement={() => changeHours(Math.max(minHours, hours - HOUR_STEP))}
            onIncrement={() => changeHours(Math.min(maxHours, hours + HOUR_STEP))}
          />
        </View>
      ) : null}

      {customerMustPickServiceLocation(configuredLocation) ? (
        <View style={styles.section}>
          <AppText variant="label" style={sectionLabelStyle}>
            Where do you need it?
          </AppText>
          <View style={styles.chipRowWrap}>
            {(['at_salon', 'mobile'] as const).map((loc) =>
              renderChip(
                loc,
                SERVICE_LOCATION_CUSTOMER_LABELS[loc],
                customerLocationChoice === loc,
                () => setCustomerLocationChoice(loc),
              ),
            )}
          </View>
        </View>
      ) : null}

      {availableAddOns.length ? (
        <View style={styles.section}>
          <AppText variant="label" style={sectionLabelStyle}>
            {fixedDates ? 'Add anything else? (for each seat)' : 'Add anything else?'}
          </AppText>
          <View style={styles.chipRowWrap}>
            {availableAddOns.map((addon) => {
              const id = String(addon._id);
              const selected = selectedAddOnIds.includes(id);
              const label = formatAddOnPillLabel(
                addon,
                service,
                displayPricing.currencyLabel,
                displayPricing.conversionRate || 1,
              );
              return renderChip(id, label, selected, () => toggleAddOn(id));
            })}
          </View>
        </View>
      ) : null}

      {usesStaff ? (
        <View style={styles.section}>
          <AppText variant="label" style={sectionLabelStyle}>
            Who would you like?
          </AppText>
          {loadingStaff ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipScrollBleed}
              contentContainerStyle={styles.chipRow}
            >
              {staffOptions.map((member) => {
                const id = String(member._id);
                return renderChip(id, member.displayName || 'Staff', selectedStaffId === id, () => {
                  setSelectedStaffId(id);
                  setSelectedDate(null);
                  setSelectedSlot(null);
                });
              })}
            </ScrollView>
          )}
        </View>
      ) : null}

      {fixedDates ? (
        <View style={styles.section}>
          <AppText variant="label" style={sectionLabelStyle}>
            {sessions.length === 1 ? 'Date' : 'Choose a date'}
          </AppText>
          {loadingSlots ? (
            <ActivityIndicator color={colors.primary} />
          ) : sessions.length === 0 ? (
            <AppText variant="bodySmall" color="textMuted">
              No upcoming dates right now. Please check back later.
            </AppText>
          ) : (
            sessions.map((session) => {
              const selected = selectedSession?.sessionId === session.sessionId;
              const full = session.placesLeft < 1;
              const offer = session.earlyBird;
              const label = sessionLabel(session);
              return (
                <Pressable
                  key={session.sessionId}
                  accessibilityRole="radio"
                  accessibilityState={{ selected, disabled: full }}
                  disabled={full}
                  onPress={() => {
                    setSelectedSession(session);
                    setPlaces((n) => Math.min(n, session.placesLeft));
                  }}
                  style={[
                    styles.sessionCard,
                    { borderColor: selected ? colors.primary : theme?.pillBorder ?? colors.borderForm },
                    selected ? styles.sessionChosen : null,
                    full ? styles.sessionFull : null,
                  ]}
                >
                  <Ionicons
                    name={selected ? 'radio-button-on' : 'radio-button-off'}
                    size={22}
                    color={selected ? colors.primary : colors.borderForm}
                  />
                  <View style={styles.sessionText}>
                    <AppText variant="bodyMedium" style={styles.sessionDay}>
                      {label.day}
                    </AppText>
                    <AppText variant="bodySmall">{label.time}</AppText>
                  {offer && !full && earlyBirdSeats(offer) ? (
                    <AppText variant="bodySmall" color="success" style={styles.earlyBird}>
                      {[
                        `Early bird ${formatServicePriceLabel(
                          displayPricing.currencyLabel,
                          show(pricing.base * offer.factor),
                        )} (${
                          offer.amount
                            ? formatServicePriceLabel(
                                displayPricing.currencyLabel,
                                show(pricing.base * (1 - offer.factor)),
                              )
                            : `${offer.percent}%`
                        } off)`,
                        offer.seatsLeft ? `${formatSeats(offer.seatsLeft)} left at this price` : '',
                        offer.until ? `until ${formatDay(offer.until)}` : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </AppText>
                  ) : null}
                  </View>
                  <AppText variant="bodySmall" color="textMuted">
                    {full ? 'Fully booked' : `${formatSeats(session.placesLeft)} left`}
                  </AppText>
                </Pressable>
              );
            })
          )}
          {sessions.length ? timesNote : null}
        </View>
      ) : null}

      {selectedSession ? (
        <View style={styles.section}>
          <AppText variant="label" style={sectionLabelStyle}>
            How many seats?
          </AppText>
          <QuantityStepper
            value={places}
            text={formatSeats(places)}
            name="seats"
            max={selectedSession.placesLeft}
            onDecrement={() => setPlaces((n) => Math.max(1, n - 1))}
            onIncrement={() => setPlaces((n) => Math.min(selectedSession.placesLeft, n + 1))}
          />
        </View>
      ) : null}

      {fixedDates ? null : (
      <View style={styles.section}>
        <AppText variant="label" style={sectionLabelStyle}>
          Date
        </AppText>
        {!loadingSlots && availableMonths.length > 1 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipScrollBleed}
            contentContainerStyle={styles.chipRow}
          >
            {availableMonths.map((month) =>
              renderChip(month, formatBookingMonthLabel(month), shownMonth === month, () => {
                if (month === shownMonth) {
                  return;
                }
                setPickedMonth(month);
                setSelectedDate(null);
                setSelectedSlot(null);
              }),
            )}
          </ScrollView>
        ) : null}
        {loadingSlots ? (
          <ActivityIndicator color={colors.primary} />
        ) : !availableDates.length ? (
          <AppText variant="bodySmall" color="textMuted">
            {usesStaff && !selectedStaffId
              ? 'Choose a team member to see the free days.'
              : 'No free days right now. Please check back later.'}
          </AppText>
        ) : (
          <ScrollView
            key={shownMonth}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipScrollBleed}
            contentContainerStyle={styles.chipRow}
          >
            {availableDates.filter((date) => date.startsWith(shownMonth)).map((date) =>
              renderChip(date, formatBookingDateLabel(date), selectedDate === date, () => {
                setSelectedDate(date);
                setSelectedSlot(null);
              }),
            )}
          </ScrollView>
        )}
      </View>
      )}

      {selectedDate ? (
        <View style={styles.section}>
          <AppText variant="label" style={sectionLabelStyle}>
            Time
          </AppText>
          <View style={styles.chipRowWrap}>
            {(slotsByDate[selectedDate] ?? []).map((slot) =>
              renderChip(
                `${slot.startsAt}-${slot.time}`,
                clock(slot.time),
                selectedSlot?.startsAt === slot.startsAt,
                () => setSelectedSlot(slot),
              ),
            )}
          </View>
          {timesNote}
        </View>
      ) : null}

      <View style={[styles.totalRow, { borderTopColor: theme?.border ?? colors.border }]}>
        <View style={styles.sessionText}>
          <AppText variant="label" style={sectionLabelStyle}>
            Total
          </AppText>
          <AppText variant="bodySmall" color="textMuted">
            {[
              hourly
                ? formatHours(hours)
                : fixedDates
                  ? formatSeats(places)
                  : `${computeEffectiveServiceDurationMinutes(service, pricing.addOnExtraMinutes, hours)} min`,
              earlySeats ? `early bird price on ${formatSeats(earlySeats)}` : '',
              pricing.addOnTotal > 0 ? 'with add-ons' : '',
            ]
              .filter(Boolean)
              .join(', ')}
          </AppText>
        </View>
        <AppText variant="h3" style={styles.total}>
          {formatServicePriceLabel(displayPricing.currencyLabel, displayTotal)}
        </AppText>
      </View>
    </View>
  );
},
);

const styles = StyleSheet.create({
  bookingRoot: {
    gap: spacing.md,
    alignSelf: 'stretch',
  },
  earlyBird: {
    fontWeight: '600',
  },
  priceLine: {
    marginTop: spacing.xs,
  },
  section: {
    gap: spacing.sm,
  },
  chipScrollBleed: {
    marginHorizontal: -spacing.lg,
  },
  chipRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.lg,
  },
  chipRowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  sessionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.large,
    borderWidth: 1,
  },
  sessionChosen: { backgroundColor: colors.primarySoft },
  sessionText: { flex: 1, gap: 2 },
  sessionDay: { fontWeight: '600' },
  sessionFull: { opacity: 0.55 },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  total: { color: colors.textPrimary },
  quoteBox: {
    padding: spacing.md,
    borderRadius: radius.large,
    backgroundColor: colors.primarySoft,
    gap: spacing.xs,
  },
});
