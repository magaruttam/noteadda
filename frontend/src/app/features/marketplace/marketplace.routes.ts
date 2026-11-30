import { Routes } from '@angular/router';

export const MARKETPLACE_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/marketplace-home/marketplace-home').then((m) => m.MarketplaceHomeComponent),
  },
  {
    path: 'notes',
    loadComponent: () =>
      import('./pages/notes-catalog/notes-catalog').then((m) => m.NotesCatalogComponent),
  },
  {
    path: 'notes/:id',
    loadComponent: () =>
      import('./pages/note-detail/note-detail').then((m) => m.NoteDetailComponent),
  },
  {
    path: 'users/:id',
    loadComponent: () =>
      import('./pages/user-profile/user-profile').then((m) => m.UserProfileComponent),
  },
  {
    path: 'favorites',
    loadComponent: () =>
      import('./pages/favorites/favorites').then((m) => m.FavoritesComponent),
  },
  {
    path: 'law-past-questions',
    title: 'Law Past Questions | NoteAdda',
    loadComponent: () =>
      import('./pages/law-past-questions/law-past-questions').then(
        (m) => m.LawPastQuestionsComponent,
      ),
  },
  {
    path: 'law-past-questions/:semesterId',
    title: 'Law Exam Years | NoteAdda',
    loadComponent: () =>
      import('./pages/law-past-questions/law-semester-years').then(
        (m) => m.LawSemesterYearsComponent,
      ),
  },
  {
    path: 'law-past-questions/:semesterId/:year',
    title: 'Law Exam Papers | NoteAdda',
    loadComponent: () =>
      import('./pages/law-past-questions/law-year-papers').then(
        (m) => m.LawYearPapersComponent,
      ),
  },
];
