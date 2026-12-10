import { Component, computed, input, model } from '@angular/core';
import { calendarParts } from '../events/event-list';
import { type ResponsePlanning, type ResponseSelection } from './guest-model';

export function selectionIsCurrent(planning: ResponsePlanning, selection: ResponseSelection): boolean {
  if ('pollRevision' in selection) {
    return planning.eventType === 'DATE_POLL' && planning.datePoll?.pollRevision === selection.pollRevision &&
      selection.candidateDateIds.every((id) => planning.datePoll?.candidateDates.some((date) => date.id === id));
  }
  return planning.eventType === 'FIXED_DATE' && planning.scheduleVersion === selection.scheduleVersion &&
    selection.responseOptionIds.length > 0 &&
    selection.responseOptionIds.every((id) => planning.responseOptions?.some((option) => option.id === id));
}

@Component({
  selector: 'gtog-guest-response-selection',
  styleUrl: './guest.css',
  template: `
    <fieldset [disabled]="disabled()">
      @if (planning().eventType === 'DATE_POLL') {
        <legend>¿Qué fechas te vienen bien?</legend>
        <p>Puedes elegir varias fechas o indicar que ninguna te viene bien.</p>
        <div class="choices date-choices">
          @for (date of dates(); track date.id) {
            <label class="choice">
              <input type="checkbox" #checked [checked]="selectedIds().includes(date.id)" (change)="toggle(date.id, checked.checked)">
              <strong class="day">{{ date.day }}</strong>
              <span><strong>{{ date.weekday }}</strong>
                <small>{{ date.month }} de {{ date.year }} @if (date.startTime) { · {{ date.startTime }} }</small>
              </span>
            </label>
          }
        </div>
        <label class="choice"><input #unavailable type="checkbox" [checked]="none()" (change)="chooseNone(unavailable.checked)">Ninguna de las fechas</label>
        <p aria-live="polite">{{ selectedIds().length }} fechas seleccionadas</p>
      } @else {
        <legend>Selecciona todas las opciones que correspondan</legend>
        @if (unavailableOptions()) {
          <p>Alguna opción de tu respuesta guardada ya no está disponible. Tu respuesta se mantiene hasta que guardes los cambios.</p>
        }
        <div class="choices">
          @for (option of planning().responseOptions; track option.id) {
            <label class="choice">
              <input type="checkbox" #checked [checked]="selectedIds().includes(option.id)" (change)="toggle(option.id, checked.checked)">
              <span>{{ option.label }}</span>
            </label>
          }
        </div>
        <p aria-live="polite">{{ selectedIds().length }} {{ selectedIds().length === 1 ? 'opción seleccionada' : 'opciones seleccionadas' }}</p>
      }
    </fieldset>
  `,
})
export class GuestResponseSelection {
  readonly planning = input.required<ResponsePlanning>();
  readonly selection = model<ResponseSelection | null>(null);
  readonly disabled = input(false);
  readonly unavailableOptions = input(false);

  protected readonly dates = computed(() => (this.planning().datePoll?.candidateDates ?? []).map(
    (date) => ({ ...date, ...calendarParts(date.date) }),
  ));
  private readonly current = computed(() => {
    const selection = this.selection();
    return selection && selectionIsCurrent(this.planning(), selection) ? selection : null;
  });
  protected readonly selectedIds = computed(() => {
    const current = this.current();
    return current ? 'pollRevision' in current ? current.candidateDateIds : current.responseOptionIds : [];
  });
  protected readonly none = computed(() => {
    const current = this.current();
    return !!current && 'pollRevision' in current && current.candidateDateIds.length === 0;
  });

  protected toggle(id: string, checked: boolean): void {
    const current = this.selectedIds();
    const ids = checked ? [...new Set([...current, id])] : current.filter((value) => value !== id);
    const { datePoll, scheduleVersion } = this.planning();
    if (!ids.length) this.selection.set(null);
    else if (datePoll) this.selection.set({ pollRevision: datePoll.pollRevision, candidateDateIds: ids });
    else if (scheduleVersion !== undefined) this.selection.set({ scheduleVersion, responseOptionIds: ids });
  }

  protected chooseNone(checked: boolean): void {
    const poll = this.planning().datePoll;
    this.selection.set(checked && poll ? { pollRevision: poll.pollRevision, candidateDateIds: [] } : null);
  }
}
