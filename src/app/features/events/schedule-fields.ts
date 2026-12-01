import { Component, input } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, type FormArray } from '@angular/forms';
import { maxDates, maxOptions, type AnswerOption, type Candidate } from './creation/draft-model';

export function optionRow(row: Partial<AnswerOption> = {}) {
  return new FormGroup({
    id: new FormControl(row.id ?? '', { nonNullable: true }),
    label: new FormControl(row.label ?? '', { nonNullable: true }),
    countsAsAttendance: new FormControl(row.countsAsAttendance ?? false, { nonNullable: true }),
  });
}

export function candidateRow(row: Partial<Candidate> = {}) {
  return new FormGroup({
    id: new FormControl(row.id ?? '', { nonNullable: true }),
    date: new FormControl(row.date ?? '', { nonNullable: true }),
    startTime: new FormControl(row.startTime ?? '', { nonNullable: true }),
  });
}

@Component({
  selector: 'gtog-schedule-fields',
  imports: [ReactiveFormsModule],
  templateUrl: './schedule-fields.html',
  styleUrl: './schedule-fields.css',
})
export class ScheduleFields {
  readonly options = input<FormArray<ReturnType<typeof optionRow>>>();
  readonly candidates = input<FormArray<ReturnType<typeof candidateRow>>>();
  readonly usedOptions = input<ReadonlySet<string>>();
  readonly reorder = input(false);
  protected readonly maxDates = maxDates;
  protected readonly maxOptions = maxOptions;
  protected readonly optionRow = optionRow;
  protected readonly candidateRow = candidateRow;

  protected clearTime(rows: FormArray<ReturnType<typeof candidateRow>>, index: number, summary: HTMLElement): void {
    rows.at(index).controls.startTime.setValue('');
    summary.focus();
  }

  protected move(rows: FormArray<ReturnType<typeof candidateRow>>, index: number, offset: number): void {
    const destination = index + offset;
    if (destination < 0 || destination >= rows.length) return;
    const row = rows.at(index);
    rows.removeAt(index);
    rows.insert(destination, row);
  }
}
