import { __decorate } from "tslib";
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
let Home = class Home {
};
Home = __decorate([
    Component({
        imports: [RouterLink],
        standalone: true,
        selector: 'app-home',
        styleUrl: './home.scss',
        templateUrl: './home.html',
    })
], Home);
export { Home };
