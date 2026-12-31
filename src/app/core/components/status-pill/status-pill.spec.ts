import { ComponentFixture, TestBed } from '@angular/core/testing';
import { StatusPill } from './status-pill';

describe('StatusPill', () => {
  let fixture: ComponentFixture<StatusPill>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [StatusPill] });
    fixture = TestBed.createComponent(StatusPill);
  });

  const render = async (label: string, tone?: string): Promise<HTMLElement> => {
    fixture.componentRef.setInput('label', label);
    if (tone) {
      fixture.componentRef.setInput('tone', tone);
    }
    await fixture.whenStable();
    return fixture.nativeElement.querySelector('span');
  };

  it('shows the supplied label with the muted tone by default', async () => {
    const pill = await render('Pendiente');

    expect(pill.textContent).toContain('Pendiente');
    expect(pill.classList).toContain('text-muted-foreground');
  });

  it('applies the requested existing tone', async () => {
    const destructive = await render('Error', 'destructive');
    expect(destructive.classList).toContain('text-destructive');

    const accent = await render('Listo', 'accent');
    expect(accent.classList).toContain('text-accent');
  });

  it('applies fixed high-contrast classes for the sky tone', async () => {
    const pill = await render('Pedido realizado', 'sky');

    expect(pill.classList).toContain('bg-sky-100');
    expect(pill.classList).toContain('text-sky-950');
  });

  it('applies fixed high-contrast classes for the amber tone', async () => {
    const pill = await render('En preparación', 'amber');

    expect(pill.classList).toContain('bg-amber-200');
    expect(pill.classList).toContain('text-amber-950');
  });

  it('applies fixed high-contrast classes for the green tone', async () => {
    const pill = await render('Enviado', 'green');

    expect(pill.classList).toContain('bg-green-200');
    expect(pill.classList).toContain('text-green-950');
  });

  it('applies fixed high-contrast classes for the black tone', async () => {
    const pill = await render('Recibido', 'black');

    expect(pill.classList).toContain('bg-black');
    expect(pill.classList).toContain('text-white');
  });

  it('does not inherit shop theme tokens for sale status tones', async () => {
    const pill = await render('Enviado', 'green');

    expect(pill.classList).not.toContain('text-accent');
    expect(pill.classList).not.toContain('border-accent');
    expect(pill.classList).not.toContain('text-foreground');
  });
});
