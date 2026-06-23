import { useState } from "react";
import { Link } from "wouter";
import { useGetOrdersCalendar, getGetOrdersCalendarQueryKey } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { format, getDaysInMonth, startOfMonth, getDay } from "date-fns";
import { Camera, Video, Clock, MapPin, Calendar as CalIcon, ChevronLeft, ChevronRight, Layers } from "lucide-react";

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const DAYS   = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

const STATUS_COLORS: Record<string, string> = {
  pending:         "bg-amber-500/20 text-amber-300 border-amber-600/40",
  confirmed:       "bg-blue-500/20 text-blue-300 border-blue-600/40",
  completed:       "bg-emerald-500/20 text-emerald-300 border-emerald-600/40",
  fully_completed: "bg-emerald-500/20 text-emerald-300 border-emerald-600/40",
  cancelled:       "bg-zinc-700/30 text-zinc-400 border-zinc-600/40",
};

function countLabel(n: number) {
  if (n === 0) return null;
  return n;
}

function DayCell({ day, bookings, isToday, isSelected, onClick }: {
  day: number;
  bookings: number;
  isToday: boolean;
  isSelected: boolean;
  onClick: () => void;
}) {
  const hasPhoto = false;
  const level = bookings === 0 ? 0 : bookings === 1 ? 1 : bookings <= 3 ? 2 : 3;

  const bg = isSelected
    ? "bg-blue-600 border-blue-500"
    : level === 3 ? "bg-blue-800/70 border-blue-500/80"
    : level === 2 ? "bg-blue-900/50 border-blue-600/50"
    : level === 1 ? "bg-blue-950/60 border-blue-700/40"
    : "bg-transparent border-slate-800/60";

  const numColor = isSelected ? "text-white" : isToday ? "text-blue-300" : "text-slate-200";

  return (
    <button
      onClick={onClick}
      className={`relative aspect-square w-full flex flex-col items-center justify-center gap-0.5 rounded-lg border transition-all duration-150 group ${bg} ${bookings > 0 ? "cursor-pointer hover:border-blue-400/80 hover:brightness-110" : "cursor-default"} ${isToday && !isSelected ? "ring-1 ring-slate-400/60" : ""}`}
    >
      <span className={`text-sm font-bold leading-none ${numColor}`}>{day}</span>
      {bookings > 0 && (
        <span className={`text-[10px] font-black leading-none tabular-nums ${isSelected ? "text-blue-100" : "text-blue-300"}`}>
          {bookings}
        </span>
      )}
    </button>
  );
}

export default function CalendarView() {
  const now = new Date();
  const [viewYear,  setViewYear]  = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth() + 1);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [popupOpen,    setPopupOpen]    = useState(false);

  const { data: calendarDays, isLoading } = useGetOrdersCalendar(
    { month: viewMonth, year: viewYear },
    { query: { queryKey: getGetOrdersCalendarQueryKey({ month: viewMonth, year: viewYear }) } }
  );

  type DayData = { date: string; count: number; orders: any[] };
  const bookingMap = new Map<string, DayData>();
  (calendarDays ?? []).forEach(d => bookingMap.set(d.date, d as unknown as DayData));

  const totalBookings    = (calendarDays ?? []).reduce((s, d) => s + d.count, 0);
  const photoCount       = (calendarDays ?? []).flatMap(d => d.orders).filter((o: any) => o.serviceType === "photography").length;
  const videoCount       = (calendarDays ?? []).flatMap(d => d.orders).filter((o: any) => o.serviceType === "videography").length;
  const bothCount        = (calendarDays ?? []).flatMap(d => d.orders).filter((o: any) => o.serviceType === "both").length;
  const selectedDayData  = selectedDate ? bookingMap.get(selectedDate) : null;

  function goToPrev() {
    if (viewMonth === 1) { setViewMonth(12); setViewYear(y => y - 1); }
    else setViewMonth(m => m - 1);
  }
  function goToNext() {
    if (viewMonth === 12) { setViewMonth(1); setViewYear(y => y + 1); }
    else setViewMonth(m => m + 1);
  }
  function handleDayClick(dateStr: string) {
    const d = bookingMap.get(dateStr);
    if (d && d.count > 0) {
      setSelectedDate(dateStr);
      setPopupOpen(true);
    }
  }

  // Build calendar grid
  const firstDay  = getDay(startOfMonth(new Date(viewYear, viewMonth - 1, 1)));
  const daysCount = getDaysInMonth(new Date(viewYear, viewMonth - 1, 1));
  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysCount }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const todayStr = format(now, "yyyy-MM-dd");
  const yearOptions: number[] = [];
  for (let y = now.getFullYear() - 3; y <= now.getFullYear() + 3; y++) yearOptions.push(y);

  const bookedDays = (calendarDays ?? []).filter(d => d.count > 0).sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <div className="max-w-6xl mx-auto p-4 space-y-4">

        {/* ── Header ── */}
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[3px]">Vexon Studio</p>
            <h1 className="text-xl font-extrabold text-white tracking-tight mt-0.5">Booking Calendar</h1>
          </div>

          {/* Stats chips */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs">
              <CalIcon className="w-3 h-3 text-slate-500" />
              <span className="font-black text-white">{totalBookings}</span>
              <span className="text-slate-500">bookings</span>
            </div>
            {photoCount > 0 && (
              <div className="flex items-center gap-1.5 bg-blue-950/60 border border-blue-800/40 rounded-lg px-3 py-1.5 text-xs">
                <Camera className="w-3 h-3 text-blue-400" />
                <span className="font-bold text-blue-300">{photoCount} photo</span>
              </div>
            )}
            {videoCount > 0 && (
              <div className="flex items-center gap-1.5 bg-purple-950/60 border border-purple-800/40 rounded-lg px-3 py-1.5 text-xs">
                <Video className="w-3 h-3 text-purple-400" />
                <span className="font-bold text-purple-300">{videoCount} video</span>
              </div>
            )}
            {bothCount > 0 && (
              <div className="flex items-center gap-1.5 bg-rose-950/60 border border-rose-800/40 rounded-lg px-3 py-1.5 text-xs">
                <Layers className="w-3 h-3 text-rose-400" />
                <span className="font-bold text-rose-300">{bothCount} both</span>
              </div>
            )}
          </div>
        </div>

        {/* ── Navigation ── */}
        <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl p-3">
          <button
            onClick={goToPrev}
            className="p-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 hover:border-slate-600 transition-colors text-slate-300"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 flex-1">
            <Select value={String(viewMonth)} onValueChange={v => setViewMonth(parseInt(v))}>
              <SelectTrigger className="flex-1 bg-slate-800 border-slate-700 text-white h-8 text-sm font-bold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MONTHS.map((m, i) => (
                  <SelectItem key={m} value={String(i + 1)}>{m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={String(viewYear)} onValueChange={v => setViewYear(parseInt(v))}>
              <SelectTrigger className="w-[88px] bg-slate-800 border-slate-700 text-white h-8 text-sm font-bold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {yearOptions.map(y => (
                  <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <button
            onClick={goToNext}
            className="p-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 hover:border-slate-600 transition-colors text-slate-300"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <Button
            variant="ghost" size="sm"
            onClick={() => { setViewYear(now.getFullYear()); setViewMonth(now.getMonth() + 1); }}
            className="text-xs text-slate-400 hover:text-white border border-slate-700 bg-slate-800 hover:bg-slate-700 h-8 px-3"
          >
            Today
          </Button>
        </div>

        {/* ── Calendar grid ── */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          {isLoading && (
            <div className="py-2 text-center text-xs text-slate-500 animate-pulse border-b border-slate-800">
              Loading bookings…
            </div>
          )}

          {/* Day headers */}
          <div className="grid grid-cols-7 border-b border-slate-800">
            {DAYS.map(d => (
              <div key={d} className="py-2.5 text-center text-[11px] font-black text-slate-500 uppercase tracking-widest">
                {d}
              </div>
            ))}
          </div>

          {/* Cells */}
          <div className="grid grid-cols-7 gap-1 p-2">
            {cells.map((day, idx) => {
              if (day === null) {
                return <div key={`empty-${idx}`} className="aspect-square" />;
              }
              const mm   = String(viewMonth).padStart(2, "0");
              const dd   = String(day).padStart(2, "0");
              const dateStr = `${viewYear}-${mm}-${dd}`;
              const count   = bookingMap.get(dateStr)?.count ?? 0;
              const isToday = dateStr === todayStr;
              const isSelected = dateStr === selectedDate && popupOpen;

              return (
                <DayCell
                  key={dateStr}
                  day={day}
                  bookings={count}
                  isToday={isToday}
                  isSelected={isSelected}
                  onClick={() => handleDayClick(dateStr)}
                />
              );
            })}
          </div>

          {/* Legend */}
          <div className="border-t border-slate-800 px-4 py-2.5 flex items-center gap-5 text-[11px] text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-blue-950/70 border border-blue-700/40 inline-block" />
              1 booking
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-blue-900/60 border border-blue-600/50 inline-block" />
              2–3 bookings
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-blue-800/80 border border-blue-500/70 inline-block" />
              4+ bookings
            </span>
            <span className="flex items-center gap-1.5 ml-auto">
              <span className="w-3 h-3 rounded border border-slate-400/50 inline-block" />
              Today
            </span>
          </div>
        </div>

        {/* ── Bookings list ── */}
        {bookedDays.length > 0 && (
          <div className="space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-[3px] text-slate-500">
              All Bookings — {MONTHS[viewMonth - 1]} {viewYear}
            </p>
            {bookedDays.map(day => (
              <div key={day.date} className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                <div className="px-4 py-2 bg-slate-800/60 border-b border-slate-700/50 flex items-center gap-3">
                  <CalIcon className="w-3.5 h-3.5 text-slate-500" />
                  <span className="text-xs font-black text-white">
                    {format(new Date(day.date + "T00:00:00"), "EEEE, MMMM d")}
                  </span>
                  <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-900/60 text-blue-300 border border-blue-700/40">
                    {day.count} {day.count === 1 ? "booking" : "bookings"}
                  </span>
                </div>
                {day.orders.map((order: any) => (
                  <Link
                    key={order.id}
                    href={`/orders/${order.id}`}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-slate-800/40 transition-colors border-b border-slate-800/40 last:border-0 cursor-pointer"
                  >
                    <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
                      {order.serviceType === "photography"
                        ? <Camera className="w-4 h-4 text-blue-400" />
                        : order.serviceType === "videography"
                        ? <Video className="w-4 h-4 text-purple-400" />
                        : <Layers className="w-4 h-4 text-rose-400" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-white text-sm truncate">{order.clientName}</p>
                      <p className="text-xs text-slate-400 truncate">{order.subType || order.serviceType}</p>
                    </div>
                    <div className="text-right shrink-0 space-y-0.5">
                      {order.eventTime && (
                        <p className="text-xs font-semibold text-slate-300 flex items-center gap-1 justify-end">
                          <Clock className="w-3 h-3" />{order.eventTime}
                        </p>
                      )}
                      {order.eventLocation && (
                        <p className="text-[11px] text-slate-500 flex items-center gap-1 justify-end">
                          <MapPin className="w-3 h-3" />{order.eventLocation}
                        </p>
                      )}
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ml-2 shrink-0 ${STATUS_COLORS[order.status] ?? "bg-slate-800 text-slate-400 border-slate-700"}`}>
                      {order.status.replace(/_/g, " ").toUpperCase()}
                    </span>
                  </Link>
                ))}
              </div>
            ))}
          </div>
        )}

        {/* ── Empty state ── */}
        {totalBookings === 0 && !isLoading && (
          <div className="text-center py-16 border border-dashed border-slate-800 rounded-2xl text-slate-600">
            <CalIcon className="w-10 h-10 mx-auto mb-3 opacity-20" />
            <p className="text-sm font-semibold">No bookings in {MONTHS[viewMonth - 1]} {viewYear}</p>
            <p className="text-xs mt-1 text-slate-700">Navigate to a different month or add orders.</p>
          </div>
        )}
      </div>

      {/* ── Day popup ── */}
      <Dialog open={popupOpen} onOpenChange={setPopupOpen}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="font-black text-white flex items-center gap-2 text-base">
              <CalIcon className="w-4 h-4 text-blue-400" />
              {selectedDate ? format(new Date(selectedDate + "T00:00:00"), "EEEE, MMMM d, yyyy") : ""}
            </DialogTitle>
            <DialogDescription className="sr-only">Bookings scheduled for the selected date</DialogDescription>
          </DialogHeader>
          {selectedDayData && selectedDayData.count > 0 ? (
            <div className="space-y-2 mt-1">
              {(selectedDayData as any).orders.map((order: any) => (
                <Link
                  key={order.id}
                  href={`/orders/${order.id}`}
                  onClick={() => setPopupOpen(false)}
                  className="flex items-start gap-3 p-3 rounded-xl bg-slate-800/60 border border-slate-700/50 hover:border-blue-600/50 hover:bg-slate-800 transition-colors cursor-pointer block"
                >
                  <div className="w-9 h-9 rounded-lg bg-slate-700 border border-slate-600 flex items-center justify-center shrink-0">
                    {order.serviceType === "photography"
                      ? <Camera className="w-4 h-4 text-blue-400" />
                      : order.serviceType === "videography"
                      ? <Video className="w-4 h-4 text-purple-400" />
                      : <Layers className="w-4 h-4 text-rose-400" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-black text-white text-sm">{order.clientName}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${STATUS_COLORS[order.status] ?? "bg-slate-700 text-slate-400 border-slate-600"}`}>
                        {order.status.replace(/_/g, " ").toUpperCase()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{order.subType || order.serviceType}</p>
                    {order.eventTime && (
                      <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {order.eventTime}{order.duration ? ` · ${order.duration}h` : ""}
                      </p>
                    )}
                    {order.eventLocation && (
                      <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                        <MapPin className="w-3 h-3" />{order.eventLocation}
                      </p>
                    )}
                  </div>
                </Link>
              ))}
              <p className="text-[10px] text-slate-600 text-center pt-1">Click any booking to view full details</p>
            </div>
          ) : (
            <div className="text-center py-8 text-slate-600 text-sm">No events for this date.</div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
