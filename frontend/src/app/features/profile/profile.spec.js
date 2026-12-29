import { TestBed } from '@angular/core/testing';
import { Profile } from './profile';
describe('Profile', () => {
    let component;
    let fixture;
    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [Profile],
        }).compileComponents();
        fixture = TestBed.createComponent(Profile);
        component = fixture.componentInstance;
        await fixture.whenStable();
    });
    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
