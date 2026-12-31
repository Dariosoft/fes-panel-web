import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ExclusivityBanner } from './exclusivity-banner';

describe('ExclusivityBanner', () => {
  let fixture: ComponentFixture<ExclusivityBanner>;

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [ExclusivityBanner] });
    fixture = TestBed.createComponent(ExclusivityBanner);
    await fixture.whenStable();
  });

  it('shows the fixed exclusivity message with a lock icon and no external image', () => {
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('Solo el vendedor puede realizar esta acción');
    expect(element.querySelector('lucide-icon')).not.toBeNull();
    expect(element.querySelector('img')).toBeNull();
    expect(element.querySelector('[src]')).toBeNull();
    expect(element.querySelector('[href]')).toBeNull();
  });

  it('exposes the banner as a note region', () => {
    expect(fixture.nativeElement.querySelector('[role="note"]')).not.toBeNull();
  });
});
