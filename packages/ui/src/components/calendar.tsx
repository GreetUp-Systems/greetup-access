"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef } from "react";
import { type DayButtonProps, DayPicker, type Matcher, type Modifiers } from "react-day-picker";
import { ptBR } from "react-day-picker/locale";

import { buttonVariants } from "@access/ui/components/button";
import { cn } from "@access/ui/lib/utils";

const monthFormat = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" });
const dayFormat = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const weekdays = ["D", "S", "T", "Q", "Q", "S", "S"] as const;

const capitalized = (text: string): string =>
  text.charAt(0).toLocaleUpperCase("pt-BR") + text.slice(1);

const chosen = (modifiers: Modifiers): boolean =>
  modifiers.start === true || modifiers.end === true;

/** Figma: Dia (673:152). */
function DayButton({ day, modifiers, className, ...props }: DayButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (modifiers.focused) {
      ref.current?.focus();
    }
  }, [modifiers.focused]);
  return (
    <button
      ref={ref}
      type="button"
      data-day={day.isoDate}
      aria-pressed={chosen(modifiers)}
      className={cn(
        "mx-auto flex size-day cursor-pointer items-center justify-center rounded-full type-body-m text-text-primary tabular-nums outline-none hover:bg-glass-lens focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-accent focus-visible:outline-solid",
        "disabled:pointer-events-none disabled:text-text-tertiary disabled:opacity-50",
        modifiers.today && "type-body-m-strong text-text-accent",
        modifiers.end && "border-2 border-border-accent type-body-m-strong text-text-primary",
        modifiers.start &&
          "border-0 bg-bg-accent type-body-m-strong text-text-on-accent hover:bg-bg-accent-hover",
        className,
      )}
      {...props}
    />
  );
}

interface CalendarProps {
  /** Figma: Início and Término; what is between them has the background. */
  start: Date | null;
  end: Date | null;
  /** Its first day, or any other. */
  month: Date;
  onMonthChange: (month: Date) => void;
  /** The first month there is to see. */
  startMonth: Date;
  today: Date;
  /** The days that cannot be chosen. */
  disabled: Matcher;
  onDayClick: (day: Date) => void;
  className?: string;
}

/**
 * Figma: Calendário (674:351). A month, from Sunday, where the producer touches the day an event
 * starts and the day it ends. shadcn/ui Calendar (react-day-picker), whose arrows, Home, End and Page
 * keys move between the days. It keeps the height of six weeks, so what is below does not jump.
 */
function Calendar({ start, end, onDayClick, className, ...props }: CalendarProps) {
  const range = start !== null && end !== null && end.getTime() > start.getTime();
  return (
    <DayPicker
      locale={ptBR}
      weekStartsOn={0}
      navLayout="after"
      modifiers={{
        start: start ?? [],
        end: end !== null && end.getTime() !== start?.getTime() ? end : [],
        between: range ? { after: start, before: end } : [],
      }}
      modifiersClassNames={{ between: "bg-glass-tint-accent" }}
      formatters={{
        formatCaption: (month) => capitalized(monthFormat.format(month)),
        formatWeekdayName: (day) => weekdays[day.getDay()] ?? "",
      }}
      labels={{
        labelPrevious: () => "Mês anterior",
        labelNext: () => "Próximo mês",
        labelDayButton: (day) => dayFormat.format(day),
        labelNav: () => "Meses",
        labelGrid: (month) => monthFormat.format(month),
      }}
      classNames={{
        root: cn("w-full", className),
        months: "w-full",
        month: "relative flex w-full flex-col gap-1",
        month_caption: "flex h-control-md items-center pl-2",
        caption_label: "type-body-l-strong text-text-primary",
        nav: "absolute top-0 right-0 flex",
        button_previous: buttonVariants({ variant: "ghost", size: "icon-m" }),
        button_next: buttonVariants({ variant: "ghost", size: "icon-m" }),
        month_grid: "calendar-grid",
        weekdays: "flex",
        weekday: "h-6 flex-1 text-center type-body-s font-normal text-text-tertiary",
        weeks: "calendar-weeks",
        week: "flex",
        day: "flex h-day flex-1 items-center p-0",
        disabled: "",
        today: "",
        hidden: "invisible",
      }}
      components={{
        DayButton,
        Chevron: ({ orientation }) =>
          orientation === "left" ? <ChevronLeft aria-hidden /> : <ChevronRight aria-hidden />,
      }}
      onDayClick={(day, modifiers) => (modifiers.disabled ? undefined : onDayClick(day))}
      {...props}
    />
  );
}

export { Calendar, type CalendarProps };
