import { useState } from "react";
import { DayPicker } from "react-day-picker";
import "react-day-picker/dist/style.css";
import { format, isValid } from "date-fns";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface DatePickerCalendarProps {
  value?: string;
  onChange: (date: string) => void;
  placeholder?: string;
  bookedDates?: string[];
  label?: string;
}

export function DatePickerCalendar({ value, onChange, placeholder = "Pick a date", bookedDates = [] }: DatePickerCalendarProps) {
  const [open, setOpen] = useState(false);
  const selectedDate = value ? new Date(value) : undefined;

  const bookedDateObjects = bookedDates
    .filter(Boolean)
    .map((d) => new Date(d))
    .filter((d) => isValid(d));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn("w-full justify-start text-left font-normal", !value && "text-muted-foreground")}
        >
          <Calendar className="mr-2 h-4 w-4" />
          {value ? format(new Date(value), "MMMM d, yyyy") : placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <DayPicker
          mode="single"
          selected={selectedDate}
          onSelect={(date) => {
            if (date) {
              onChange(format(date, "yyyy-MM-dd"));
              setOpen(false);
            }
          }}
          modifiers={{ booked: bookedDateObjects }}
          modifiersClassNames={{ booked: "rdp-day_booked" }}
          components={{
            Nav: ({ onPreviousClick, onNextClick }: { onPreviousClick?: () => void; onNextClick?: () => void }) => (
              <div className="flex items-center justify-between px-3 pt-3 pb-1">
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onPreviousClick}>
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onNextClick}>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            ),
            MonthCaption: ({ calendarMonth }: { calendarMonth: { date: Date } }) => {
              const displayMonth = calendarMonth.date;
              const year = displayMonth.getFullYear();
              const monthIdx = displayMonth.getMonth();
              return (
                <YearMonthCaption
                  year={year}
                  month={monthIdx}
                  onChange={(y, m) => {
                    const d = new Date(y, m, 1);
                    onChange(format(new Date(y, m, selectedDate?.getDate() || 1), "yyyy-MM-dd"));
                  }}
                />
              );
            },
          }}
          className="rdp-custom"
          footer={
            bookedDateObjects.length > 0 ? (
              <p className="text-xs text-muted-foreground px-3 pb-3 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />
                Dates with existing bookings
              </p>
            ) : null
          }
        />
        <style>{`
          .rdp-custom { font-family: inherit; }
          .rdp-day_booked:not(.rdp-day_selected) { background: rgba(245,158,11,0.15); border-radius: 50%; color: #f59e0b; font-weight: 600; }
          .rdp-day_selected { background: hsl(var(--primary)) !important; color: hsl(var(--primary-foreground)) !important; border-radius: 50%; }
          .rdp-day_today { color: hsl(var(--primary)); font-weight: 700; }
          .rdp-day:hover:not(.rdp-day_selected) { background: hsl(var(--accent)); border-radius: 50%; }
          .rdp-table { margin: 0 8px 8px; }
          .rdp-head_cell { color: hsl(var(--muted-foreground)); font-size: 11px; font-weight: 600; }
        `}</style>
      </PopoverContent>
    </Popover>
  );
}

function YearMonthCaption({ year, month, onChange }: { year: number; month: number; onChange: (y: number, m: number) => void }) {
  const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const years = Array.from({ length: 10 }, (_, i) => year - 3 + i);

  return (
    <div className="flex items-center justify-center gap-2 px-4 py-2">
      <Select value={month.toString()} onValueChange={(v) => onChange(year, parseInt(v))}>
        <SelectTrigger className="h-7 text-xs w-[110px]"><SelectValue /></SelectTrigger>
        <SelectContent>
          {months.map((m, i) => <SelectItem key={i} value={i.toString()}>{m}</SelectItem>)}
        </SelectContent>
      </Select>
      <Select value={year.toString()} onValueChange={(v) => onChange(parseInt(v), month)}>
        <SelectTrigger className="h-7 text-xs w-[80px]"><SelectValue /></SelectTrigger>
        <SelectContent>
          {years.map((y) => <SelectItem key={y} value={y.toString()}>{y}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}
