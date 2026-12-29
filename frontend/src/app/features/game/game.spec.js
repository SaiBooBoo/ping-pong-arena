import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, vi } from 'vitest';
import { Game } from './game';
describe('Game', () => {
    let component;
    let fixture;
    const canvasContext = {
        clearRect() { },
        fillRect() { },
        setLineDash() { },
        beginPath() { },
        moveTo() { },
        lineTo() { },
        stroke() { },
        arc() { },
        fill() { },
    };
    beforeEach(async () => {
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(canvasContext);
        await TestBed.configureTestingModule({
            imports: [Game],
            providers: [provideRouter([])],
        }).compileComponents();
        fixture = TestBed.createComponent(Game);
        component = fixture.componentInstance;
        await fixture.whenStable();
    });
    afterEach(() => {
        vi.restoreAllMocks();
    });
    it('should create', () => {
        expect(component).toBeTruthy();
    });
    it('should start playing immediately when restarted', () => {
        component.restartGame();
        expect(component.status).toBe('PLAYING');
        expect(component.playerScore).toBe(0);
        expect(component.opponentScore).toBe(0);
    });
    it('should start playing immediately from the start button', () => {
        fixture.nativeElement
            .querySelector('.control-button.primary')
            .click();
        expect(component.status).toBe('PLAYING');
    });
});
