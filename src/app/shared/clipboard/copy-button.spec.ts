import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ClipboardFeedback } from './clipboard-feedback';
import { CopyButton } from './copy-button';

describe('copy feedback', () => {
  it('waits for successful clipboard completion and restores the button and icon automatically', async () => {
    vi.useFakeTimers();
    try {
      let complete!: () => void;
      const clipboard = new Promise<void>((resolve) => { complete = resolve; });
      const feedback = TestBed.inject(ClipboardFeedback);
      const copy = vi.spyOn(feedback, 'copy').mockReturnValue(clipboard);
      const fixture = TestBed.createComponent(CopyButton);
      fixture.componentRef.setInput('value', 'https://example.invalid/r/prueba');
      fixture.detectChanges();
      const root: HTMLElement = fixture.nativeElement;
      const button = root.querySelector('button')!;
      const icon = () => button.querySelector('use')?.getAttribute('href');
      button.click();
      fixture.detectChanges();
      expect(copy).toHaveBeenCalledWith('https://example.invalid/r/prueba');
      expect(button.disabled).toBe(true);
      expect(root.querySelector('.toast')).toBeNull();
      expect(icon()).toBe('brand/event-preview.svg#copy');

      complete();
      await clipboard;
      fixture.detectChanges();
      expect(button.textContent).toContain('¡Enlace copiado!');
      expect(icon()).toBe('brand/event-preview.svg#check');
      expect(root.querySelector('.toast')?.textContent).toBe('Enlace de invitación copiado al portapapeles');

      vi.advanceTimersByTime(3000);
      fixture.detectChanges();
      expect(button.textContent).toContain('Copiar enlace');
      expect(icon()).toBe('brand/event-preview.svg#copy');
      expect(root.querySelector('.toast')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
