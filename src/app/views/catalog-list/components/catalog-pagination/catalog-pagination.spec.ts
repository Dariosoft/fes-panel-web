import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CatalogPagination } from './catalog-pagination';

describe('CatalogPagination', () => {
  let fixture: ComponentFixture<CatalogPagination>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [CatalogPagination] });
    fixture = TestBed.createComponent(CatalogPagination);
  });

  const render = async (page: number, totalPages: number): Promise<void> => {
    fixture.componentRef.setInput('page', page);
    fixture.componentRef.setInput('totalPages', totalPages);
    await fixture.whenStable();
  };

  const pageButtons = (): HTMLButtonElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('button[aria-label^="Página"]'));

  it('renders nothing when there is a single page', async () => {
    await render(1, 1);

    expect(fixture.nativeElement.querySelector('nav')).toBeNull();
  });

  it('shows the current page and emits page selections', async () => {
    const selected = vi.fn();
    fixture.componentInstance.pageSelected.subscribe(selected);
    await render(2, 5);

    expect(fixture.nativeElement.textContent).toContain('Página 2 de 5');
    expect(pageButtons().map((button) => button.textContent?.trim())).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
    ]);
    expect(pageButtons()[1].getAttribute('aria-current')).toBe('page');

    pageButtons()[3].click();

    expect(selected).toHaveBeenCalledWith(4);
  });

  it('does not emit when the current page is selected', async () => {
    const selected = vi.fn();
    fixture.componentInstance.pageSelected.subscribe(selected);
    await render(2, 5);

    pageButtons()[1].click();

    expect(selected).not.toHaveBeenCalled();
  });

  it('collapses long page ranges with ellipsis', async () => {
    await render(5, 12);

    expect(pageButtons().map((button) => button.textContent?.trim())).toEqual([
      '1',
      '4',
      '5',
      '6',
      '12',
    ]);
    expect(fixture.nativeElement.textContent).toContain('…');
  });
});
