import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DEFAULT_SHOP_THEME } from '../../../../core/constants/shop-theme';
import { ShopPreview } from './shop-preview';

describe('ShopPreview', () => {
  let fixture: ComponentFixture<ShopPreview>;

  const configure = async (): Promise<void> => {
    fixture = TestBed.createComponent(ShopPreview);
    fixture.componentRef.setInput('theme', DEFAULT_SHOP_THEME);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const tabs = (): HTMLButtonElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('[role="tab"]')) as HTMLButtonElement[];

  beforeEach(async () => {
    await configure();
  });

  it('renders two tabs and keeps the catalog tab active by default', () => {
    const [catalog, detail] = tabs();

    expect(tabs()).toHaveLength(2);
    expect(catalog.textContent?.trim()).toBe('Catálogo');
    expect(detail.textContent?.trim()).toBe('Detalle de producto');
    expect(catalog.getAttribute('aria-selected')).toBe('true');
    expect(detail.getAttribute('aria-selected')).toBe('false');
  });

  it('switches the active tab when the seller selects one', () => {
    const detail = tabs()[1];

    detail.click();
    fixture.detectChanges();

    expect(tabs()[1].getAttribute('aria-selected')).toBe('true');
    expect(tabs()[0].getAttribute('aria-selected')).toBe('false');
    expect(fixture.componentInstance.activeTab()).toBe('product-detail');
  });

  it('moves between tabs with the arrow keys', () => {
    tabs()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    fixture.detectChanges();
    expect(fixture.componentInstance.activeTab()).toBe('product-detail');

    tabs()[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    fixture.detectChanges();
    expect(fixture.componentInstance.activeTab()).toBe('catalog');
  });

  it('jumps to the last and first tabs with End and Home', () => {
    tabs()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'End' }));
    fixture.detectChanges();
    expect(fixture.componentInstance.activeTab()).toBe('product-detail');

    tabs()[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }));
    fixture.detectChanges();
    expect(fixture.componentInstance.activeTab()).toBe('catalog');
  });

  it('renders exactly two labeled frames in the active tab and switches panels', () => {
    const panels = (): HTMLElement[] =>
      Array.from(fixture.nativeElement.querySelectorAll('[role="tabpanel"]'));

    expect(panels()).toHaveLength(1);
    expect(panels()[0].querySelectorAll('app-shop-preview-frame')).toHaveLength(2);
    expect(panels()[0].textContent).toContain('Escritorio');
    expect(panels()[0].textContent).toContain('Celular');

    tabs()[1].click();
    fixture.detectChanges();

    expect(panels()).toHaveLength(1);
    expect(panels()[0].id).toBe(fixture.componentInstance.panelId('product-detail'));
    expect(panels()[0].querySelectorAll('app-shop-preview-frame')).toHaveLength(2);
  });

  it('previews the hamburger menu without account text and keeps the header order', () => {
    const frames = Array.from(
      fixture.nativeElement.querySelectorAll('.shop-frame'),
    ) as HTMLElement[];

    expect(frames).toHaveLength(2);
    for (const frame of frames) {
      const header = frame.querySelector('.shop-frame__header') as HTMLElement;
      expect(header.querySelector('.shop-frame__menu')).not.toBeNull();
      expect(header.querySelector('.shop-frame__account')).toBeNull();
      expect(header.textContent).not.toContain('Dario Gutierrez');
      expect(header.textContent).not.toContain('Salir');
      expect(header.children[0].classList.contains('shop-frame__menu')).toBe(true);
      expect(header.children[1].classList.contains('shop-frame__brand')).toBe(true);
      expect(header.children[2].classList.contains('shop-frame__search')).toBe(true);
    }
  });

  it('shows five catalog products on desktop and three on mobile', () => {
    const frames = Array.from(
      fixture.nativeElement.querySelectorAll('.shop-frame'),
    ) as HTMLElement[];
    const desktop = frames.find((frame) => frame.classList.contains('shop-frame--desktop'));
    const mobile = frames.find((frame) => frame.classList.contains('shop-frame--mobile'));

    expect(desktop?.querySelectorAll('.shop-frame__card')).toHaveLength(5);
    expect(mobile?.querySelectorAll('.shop-frame__card')).toHaveLength(3);
  });

  it('uses catalog samples in the catalog tab and product samples in the detail tab', () => {
    const panel = (): HTMLElement =>
      fixture.nativeElement.querySelector('[role="tabpanel"]') as HTMLElement;

    expect(panel().textContent).toContain('Auriculares inalámbricos');

    tabs()[1].click();
    fixture.detectChanges();

    expect(panel().textContent).toContain('Mochila impermeable urbana');
  });

  it('applies the five theme colors to every frame through CSS variables', async () => {
    const theme = {
      headerBackground: '#fafafa',
      headerBorder: '#101010',
      primary: '#202020',
      accent: '#303030',
      componentBorder: '#404040',
    };
    fixture.componentRef.setInput('theme', theme);
    fixture.detectChanges();

    const frames = (): HTMLElement[] =>
      Array.from(fixture.nativeElement.querySelectorAll('.shop-frame'));

    expect(frames()).toHaveLength(2);
    for (const frame of frames()) {
      expect(frame.style.getPropertyValue('--shop-header-bg').trim()).toBe('#fafafa');
      expect(frame.style.getPropertyValue('--shop-header-border').trim()).toBe('#101010');
      expect(frame.style.getPropertyValue('--shop-primary').trim()).toBe('#202020');
      expect(frame.style.getPropertyValue('--shop-accent').trim()).toBe('#303030');
      expect(frame.style.getPropertyValue('--shop-component-border').trim()).toBe('#404040');
    }

    tabs()[1].click();
    fixture.detectChanges();

    expect(frames()).toHaveLength(2);
    for (const frame of frames()) {
      expect(frame.style.getPropertyValue('--shop-header-bg').trim()).toBe('#fafafa');
    }
  });

  it('uses primary for the brand when it reaches 4.5:1 over the header', () => {
    fixture.componentRef.setInput('theme', {
      ...DEFAULT_SHOP_THEME,
      headerBackground: '#ffffff',
      primary: '#000000',
    });
    fixture.detectChanges();

    const frame = fixture.nativeElement.querySelector('.shop-frame') as HTMLElement;
    expect(frame.style.getPropertyValue('--shop-brand').trim()).toBe('#000000');
  });

  it('falls back to the derived text color when primary lacks contrast', () => {
    fixture.componentRef.setInput('theme', {
      ...DEFAULT_SHOP_THEME,
      headerBackground: '#ffffff',
      primary: '#eeeeee',
    });
    fixture.detectChanges();

    const frame = fixture.nativeElement.querySelector('.shop-frame') as HTMLElement;
    expect(frame.style.getPropertyValue('--shop-brand').trim()).toBe('#111111');
  });

  it('derives a light brand color for a dark header', () => {
    fixture.componentRef.setInput('theme', {
      ...DEFAULT_SHOP_THEME,
      headerBackground: '#265047',
      primary: '#255b4f',
    });
    fixture.detectChanges();

    const frame = fixture.nativeElement.querySelector('.shop-frame') as HTMLElement;
    expect(frame.style.getPropertyValue('--shop-brand').trim()).toBe('#ffffff');
  });

  it('shows the shop description at the foot of the catalog frames', () => {
    fixture.componentRef.setInput('description', 'Envíos a todo el país');
    fixture.detectChanges();

    const footers = Array.from(
      fixture.nativeElement.querySelectorAll('[role="tabpanel"] .shop-frame__footer'),
    ) as HTMLElement[];

    expect(footers).toHaveLength(2);
    expect(
      footers.every((footer) => footer.textContent?.includes('Envíos a todo el país')),
    ).toBe(true);
  });

  it('renders the shop description as rich text', () => {
    fixture.componentRef.setInput(
      'description',
      '<p><strong>Envíos</strong> a todo el país</p><ul><li>Retiro en tienda</li></ul>',
    );
    fixture.detectChanges();

    const footer = fixture.nativeElement.querySelector(
      '[role="tabpanel"] .shop-frame__footer',
    ) as HTMLElement;

    expect(footer.querySelector('strong')?.textContent).toBe('Envíos');
    expect(footer.querySelector('li')?.textContent).toBe('Retiro en tienda');
  });

  it('preserves rich text color, size and alignment', () => {
    fixture.componentRef.setInput(
      'description',
      '<p class="ql-align-center" style="color: rgb(255, 0, 0);"><span class="ql-size-large">Hola</span></p>',
    );
    fixture.detectChanges();

    const footer = fixture.nativeElement.querySelector(
      '[role="tabpanel"] .shop-frame__footer',
    ) as HTMLElement;
    const paragraph = footer.querySelector('p') as HTMLElement;

    expect(paragraph.className).toContain('ql-align-center');
    expect(paragraph.getAttribute('style')).toContain('color');
    expect(paragraph.querySelector('span')?.className).toContain('ql-size-large');
  });

  it('updates name, logo and colors live in all frames without saving', () => {
    fixture.componentRef.setInput('name', 'Tienda Nueva');
    fixture.componentRef.setInput('logoUrl', '/nuevo-logo.png');
    fixture.componentRef.setInput('theme', {
      ...DEFAULT_SHOP_THEME,
      accent: '#123456',
    });
    fixture.detectChanges();

    const frames = (): HTMLElement[] =>
      Array.from(fixture.nativeElement.querySelectorAll('.shop-frame'));

    expect(frames()).toHaveLength(2);
    for (const frame of frames()) {
      expect(frame.textContent).toContain('Tienda Nueva');
      expect(frame.querySelector('img')?.getAttribute('src')).toBe('/nuevo-logo.png');
      expect(frame.style.getPropertyValue('--shop-accent').trim()).toBe('#123456');
    }

    tabs()[1].click();
    fixture.detectChanges();

    expect(frames()).toHaveLength(2);
    for (const frame of frames()) {
      expect(frame.textContent).toContain('Tienda Nueva');
      expect(frame.querySelector('img')?.getAttribute('src')).toBe('/nuevo-logo.png');
    }
  });

  it('does not require an HTTP client to render', () => {
    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Vista previa de la tienda');
  });
});
