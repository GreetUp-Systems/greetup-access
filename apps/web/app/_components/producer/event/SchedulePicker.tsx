"use client";

import { Button } from "@access/ui/components/button";
import { Calendar } from "@access/ui/components/calendar";
import { FieldError } from "@access/ui/components/field";
import { TimeStrip } from "@access/ui/components/time-strip";
import { cn } from "@access/ui/lib/utils";
import { X } from "lucide-react";
import { useId, useState } from "react";

import {
  parseClockTime,
  type ScheduleField,
  type ScheduleFields,
} from "../../../_lib/producer/event-schedule";
import {
  chooseDay,
  chooseTime,
  daysLeftText,
  durationText,
  fieldDay,
  restingTime,
  shortDay,
  timeOptions,
  todayInBrasilia,
  type WhenTarget,
  withoutEnd,
} from "../../../_lib/producer/event-when";
import { maskTime } from "../../../_lib/producer/masks";

const firstOfMonth = (day: Date): Date => new Date(day.getFullYear(), day.getMonth(), 1);

/** Figma: Começa · Termina (674:77): the day, and its time, which is also typed. */
function WhenCell({
  target,
  label,
  empty,
  date,
  time,
  chosen,
  invalid,
  onChoose,
  onTime,
}: {
  target: WhenTarget;
  label: string;
  /** What the day says before there is one. */
  empty: string;
  date: string;
  time: string;
  chosen: boolean;
  invalid: boolean;
  onChoose: () => void;
  onTime: (time: string) => void;
}) {
  const id = useId();
  // What is being typed, until it is a time.
  const [typed, setTyped] = useState<string | null>(null);
  const day = fieldDay(date);
  const dayText = day === null ? empty : shortDay(day);
  return (
    <div className="relative flex min-w-0 flex-1 flex-col gap-0-5 rounded-lg px-4 py-2">
      {/* The whole cell is the choice; the time and what is over it answer by themselves. */}
      <button
        type="button"
        aria-pressed={chosen}
        aria-label={`${label}: ${dayText}`}
        className="absolute inset-0 cursor-pointer rounded-lg outline-none focus-visible:inset-ring-2 focus-visible:inset-ring-border-accent"
        onClick={onChoose}
      />
      <span aria-hidden className="type-body-s text-text-secondary">
        {label}
      </span>
      <span className="flex min-w-0 flex-col md:flex-row md:items-center md:gap-2">
        <span
          aria-hidden
          className={cn(
            "min-w-0 flex-1 truncate",
            day === null
              ? "type-body-l text-text-secondary"
              : "type-body-l-strong text-text-primary",
          )}
        >
          {dayText}
        </span>
        <input
          id={`${id}-time`}
          aria-label={target === "start" ? "Horário de início" : "Horário de término"}
          aria-invalid={invalid ? true : undefined}
          inputMode="numeric"
          autoComplete="off"
          placeholder="00:00"
          value={typed ?? time}
          className="relative w-20 rounded-xs type-heading-h3 text-text-primary tabular-nums outline-none placeholder:text-text-tertiary focus:underline focus:decoration-border-accent focus:underline-offset-4 aria-invalid:text-text-danger md:text-right"
          onFocus={(event) => {
            onChoose();
            event.currentTarget.select();
          }}
          onChange={(event) => {
            const next = maskTime(event.target.value);
            if (parseClockTime(next) === null) {
              setTyped(next);
            } else {
              setTyped(null);
              onTime(next);
            }
          }}
          onBlur={() => setTyped(null)}
        />
      </span>
    </div>
  );
}

interface SchedulePickerProps {
  fields: ScheduleFields;
  errors: Partial<Record<ScheduleField, string>>;
  onChange: (fields: ScheduleFields) => void;
}

/**
 * Figma: Novo · 2 Quando (681:14192, 681:15677), SPEC-015 C3. The lens says whether the calendar and the
 * strip of times fill the start or the end, which is optional. The error, one at a time, takes the
 * place of the notes: Brasília's time, how far the event is and how long it takes.
 */
export function SchedulePicker({ fields, errors, onChange }: SchedulePickerProps) {
  const [target, setTarget] = useState<WhenTarget>("start");
  const now = new Date();
  const today = todayInBrasilia(now);
  const start = fieldDay(fields.startDate);
  const end = fieldDay(fields.endDate);
  const [month, setMonth] = useState(() => firstOfMonth(start ?? today));
  const time = target === "start" ? fields.startTime : fields.endTime;
  const firstDay = target === "end" && start !== null && start > today ? start : today;
  const error = errors.startDate ?? errors.startTime ?? errors.endDate ?? errors.endTime;
  const left = daysLeftText(start, now);
  const duration = durationText(fields);

  const cell = (which: WhenTarget) => ({
    target: which,
    chosen: target === which,
    onChoose: () => setTarget(which),
    onTime: (next: string) => onChange(chooseTime(fields, which, next)),
  });

  return (
    <div className="flex flex-col gap-5 md:gap-6">
      <div
        role="group"
        aria-label="Início e término"
        className="relative flex rounded-xl bg-bg-subtle p-1"
      >
        <span
          aria-hidden
          className={cn(
            "absolute inset-1 right-1/2 rounded-lg bg-glass-lens transition-transform duration-(--duration-entrada) ease-entrada",
            target === "end" && "translate-x-full",
          )}
        />
        <WhenCell
          {...cell("start")}
          label="Começa"
          empty="Escolha o dia"
          date={fields.startDate}
          time={fields.startTime}
          invalid={errors.startTime !== undefined}
        />
        <WhenCell
          {...cell("end")}
          label="Termina"
          empty="Opcional"
          date={fields.endDate}
          time={fields.endTime}
          invalid={errors.endTime !== undefined}
        />
        {fields.endDate === "" && fields.endTime === "" ? null : (
          <Button
            variant="ghost"
            size="icon-s"
            aria-label="Tirar o término"
            className="absolute top-1 right-1"
            onClick={() => {
              onChange(withoutEnd(fields));
              setTarget("start");
            }}
          >
            <X />
          </Button>
        )}
      </div>
      <Calendar
        start={start}
        end={end}
        month={month}
        onMonthChange={setMonth}
        startMonth={firstOfMonth(today)}
        today={today}
        disabled={{ before: firstDay }}
        onDayClick={(day) => onChange(chooseDay(fields, target, day))}
      />
      <TimeStrip
        // Where it rests is the start's or the end's.
        key={target}
        data-vaul-no-drag
        aria-label={target === "start" ? "Horários de início" : "Horários de término"}
        times={timeOptions}
        value={time}
        resting={restingTime[target]}
        onValueChange={(next) => onChange(chooseTime(fields, target, next))}
      />
      {error === undefined ? (
        <p className="flex min-h-5 flex-wrap gap-x-3 type-body-m text-text-secondary">
          <span>Horário de Brasília</span>
          {left === null ? null : <span>{left}</span>}
          {duration === null ? null : <span>{duration}</span>}
        </p>
      ) : (
        <FieldError id="event-when-error" className="min-h-5 type-body-m">
          {error}
        </FieldError>
      )}
    </div>
  );
}
