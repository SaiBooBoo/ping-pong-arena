export const routes = [
    {
        path: '',
        loadComponent: () => import('./features/home/home').then(m => m.Home)
    },
    {
        path: 'game',
        loadComponent: () => import('./features/game/game').then(m => m.Game)
    },
    {
        path: 'leaderboard',
        loadComponent: () => import('./features/leaderboard/leaderboard').then(m => m.Leaderboard)
    },
    {
        path: 'profile',
        loadComponent: () => import('./features/profile/profile').then(m => m.Profile)
    },
    {
        path: '**',
        redirectTo: ''
    },
    {
        path: '',
        loadComponent: () => import('./features/home/home').then(m => m.Home)
    },
];
