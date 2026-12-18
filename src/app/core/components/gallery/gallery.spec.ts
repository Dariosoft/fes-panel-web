import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Gallery } from './gallery';

describe('Gallery', () => {
  let fixture: ComponentFixture<Gallery>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [Gallery] });
    fixture = TestBed.createComponent(Gallery);
  });

  it('shows the first image and cycles through the rest', async () => {
    fixture.componentRef.setInput('images', [
      { id: 'a', url: 'https://example/a.png' },
      { id: 'b', url: 'https://example/b.png' },
    ]);
    await fixture.whenStable();

    const image = (): HTMLImageElement => fixture.nativeElement.querySelector('img');
    expect(image().getAttribute('src')).toBe('https://example/a.png');

    const buttons = fixture.nativeElement.querySelectorAll('button');
    (buttons[1] as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(image().getAttribute('src')).toBe('https://example/b.png');
  });

  it('keeps the image counter on a single line', async () => {
    fixture.componentRef.setInput('images', [
      { id: 'a', url: 'https://example/a.png' },
      { id: 'b', url: 'https://example/b.png' },
    ]);
    await fixture.whenStable();

    const counter = Array.from(fixture.nativeElement.querySelectorAll('span')).find(
      (span) => (span as HTMLElement).textContent?.trim() === '1 / 2',
    ) as HTMLElement | undefined;
    expect(counter).toBeDefined();
    expect(counter?.className).toContain('whitespace-nowrap');
  });

  it('hides the controls with a single image and uses the data url', async () => {
    fixture.componentRef.setInput('images', [{ id: 'a', dataUrl: 'data:image/png;base64,AAA' }]);
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelectorAll('button')).toHaveLength(0);
    expect((fixture.nativeElement.querySelector('img') as HTMLImageElement).getAttribute('src')).toBe(
      'data:image/png;base64,AAA',
    );
  });

  it('uses the supplied alternative text', async () => {
    fixture.componentRef.setInput('images', [{ id: 'a', url: 'https://example/a.png' }]);
    fixture.componentRef.setInput('alt', 'Vista frontal');
    await fixture.whenStable();

    expect((fixture.nativeElement.querySelector('img') as HTMLImageElement).alt).toBe('Vista frontal');
  });
});
