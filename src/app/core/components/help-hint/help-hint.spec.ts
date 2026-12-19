import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HelpHint } from './help-hint';

describe('HelpHint', () => {
  let fixture: ComponentFixture<HelpHint>;

  const button = (): HTMLButtonElement =>
    fixture.nativeElement.querySelector('button') as HTMLButtonElement;

  const tooltip = (): HTMLElement | null =>
    fixture.nativeElement.querySelector('[role="tooltip"]') as HTMLElement | null;

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [HelpHint] });
    fixture = TestBed.createComponent(HelpHint);
    fixture.componentRef.setInput('text', 'Texto de ayuda configurable.');
    fixture.componentRef.setInput('label', 'Más información de prueba');
    await fixture.whenStable();
  });

  it('renders an accessible trigger and keeps the hint hidden by default', () => {
    expect(button().getAttribute('aria-label')).toBe('Más información de prueba');
    expect(button().getAttribute('aria-expanded')).toBe('false');
    expect(tooltip()).toBeNull();
  });

  it('shows the configured text when clicked and hides it on a second click', async () => {
    button().click();
    await fixture.whenStable();

    expect(button().getAttribute('aria-expanded')).toBe('true');
    expect(tooltip()?.textContent).toContain('Texto de ayuda configurable.');
    expect(button().getAttribute('aria-describedby')).toBe(tooltip()?.id);

    button().click();
    await fixture.whenStable();

    expect(button().getAttribute('aria-expanded')).toBe('false');
    expect(tooltip()).toBeNull();
  });

  it('closes when the user clicks outside the component', async () => {
    button().click();
    await fixture.whenStable();

    document.body.click();
    await fixture.whenStable();

    expect(tooltip()).toBeNull();
  });

  it('closes when Escape is pressed', async () => {
    button().click();
    await fixture.whenStable();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();

    expect(tooltip()).toBeNull();
  });

  it('keeps the tooltip inside the viewport when the trigger is near the right edge', async () => {
    const triggerRect = new DOMRect(300, 100, 24, 24);
    const panelRect = new DOMRect(0, 0, 256, 80);
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(360);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(640);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.getAttribute('role') === 'tooltip' ? panelRect : triggerRect;
    });

    try {
      button().click();
      await fixture.whenStable();

      const panel = tooltip();
      expect(panel?.style.left).toBe('96px');
      expect(panel?.style.top).toBe('132px');
      expect(panel?.classList.contains('invisible')).toBe(false);
    } finally {
      vi.restoreAllMocks();
    }
  });
});
