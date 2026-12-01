import { Component, computed, input } from '@angular/core';
import { comparison, type FollowUpData } from './follow-up-data';

const percentageFormat = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });

@Component({
  selector: 'gtog-result-comparison',
  templateUrl: './result-comparison.html',
  styleUrl: './result-comparison.css',
})
export class ResultComparison {
  readonly data = input.required<FollowUpData>();
  protected readonly rows = computed(() => comparison(this.data()));
  protected readonly historical = computed(() => this.data().guests.reduce(
    (total, guest) => total + guest.selectedOptions.filter(({ known }) => !known).length, 0,
  ));
  protected readonly formatPercent = (value: number) => percentageFormat.format(value);
}
