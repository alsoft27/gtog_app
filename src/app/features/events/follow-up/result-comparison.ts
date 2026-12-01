import { Component, computed, input } from '@angular/core';
import { comparison, type FollowUpData } from './follow-up-data';

@Component({
  selector: 'gtog-result-comparison',
  templateUrl: './result-comparison.html',
  styleUrl: './result-comparison.css',
})
export class ResultComparison {
  readonly data = input.required<FollowUpData>();
  protected readonly rows = computed(() => comparison(this.data()));
  protected readonly knownAnswers = computed(() => this.data().options.reduce((sum, row) => sum + row.count, 0));
}
