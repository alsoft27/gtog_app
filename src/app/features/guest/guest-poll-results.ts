import { DOCUMENT, Component, computed, inject, input, signal } from '@angular/core';
import { civilLabel, type Candidate, type PollVote } from './guest-model';

@Component({
  selector: 'gtog-guest-poll-results',
  templateUrl: './guest-poll-results.html',
  styleUrls: ['../events/follow-up/result-comparison.css', './guest-poll-results.css'],
  host: { '(window:resize)': 'resize()' },
})
export class GuestPollResults {
  readonly dates = input.required<readonly Candidate[]>();
  readonly votes = input.required<readonly PollVote[]>();
  private readonly view = inject(DOCUMENT).defaultView;
  protected readonly mode = signal<'table' | 'person' | 'date'>('table');
  private readonly width = signal(this.view?.innerWidth ?? 320);
  private readonly page = signal(0);
  protected readonly selectedDate = signal('');
  protected readonly answered = computed(() => this.votes().filter(({ answered }) => answered).length);
  protected readonly rows = computed(() => this.dates().map((date) => {
    const total = this.votes().length;
    const available = this.votes().filter((vote) => this.mark(vote, date.id) === 'Disponible').length;
    return { ...date, available, percent: total > 0 && this.answered() > 0 ? Math.round(100 * available / total) : null };
  }));
  protected readonly max = computed(() => Math.max(0, ...this.rows().map(({ available }) => available)));
  protected readonly tied = computed(() => this.rows().filter(({ available }) => available === this.max()).length > 1);
  private readonly pageSize = computed(() => {
    const width = this.width();
    return width <= 480 ? 2 : width <= 720 ? 3 : width <= 1000 ? 5 : 10;
  });
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.rows().length / this.pageSize())));
  protected readonly currentPage = computed(() => Math.min(this.page(), this.pages() - 1));
  protected readonly shown = computed(() => {
    const offset = this.currentPage() * this.pageSize();
    return this.rows().slice(offset, offset + this.pageSize());
  });
  protected readonly dateGroups = computed(() => {
    const id = this.dates().find((date) => date.id === this.selectedDate())?.id ?? this.dates()[0]?.id;
    return (['Disponible', 'No disponible', 'Sin responder'] as const).map((label) => ({
      label,
      names: id ? this.votes().filter((vote) => this.mark(vote, id) === label).map(({ name }) => name) : [],
    }));
  });
  protected readonly civilLabel = civilLabel;

  protected resize(): void {
    this.width.set(this.view?.innerWidth ?? 320);
  }

  protected go(offset: number): void {
    this.page.set(this.currentPage() + offset);
  }

  protected mark(vote: PollVote, id: string): 'Disponible' | 'No disponible' | 'Sin responder' {
    return !vote.answered ? 'Sin responder' : vote.candidateDateIds.includes(id) ? 'Disponible' : 'No disponible';
  }
}
