import { createRouter, createWebHashHistory } from 'vue-router'
import { user } from '../composables/usePulse'

const authView = () => import('../views/AuthView.vue')
const journalView = () => import('../views/JournalView.vue')
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', redirect: '/workouts' },
    { path: '/workouts', name: 'workouts', component: () => import('../views/CatalogView.vue') },
    { path: '/workout/:id', name: 'workout', component: () => import('../views/WorkoutView.vue') },
    { path: '/journal', name: 'journal', component: journalView },
    { path: '/journal/:id', name: 'article', component: journalView },
    { path: '/plan', name: 'plan', meta: { private: true }, component: () => import('../views/PlanView.vue') },
    { path: '/saved', name: 'saved', meta: { private: true }, component: () => import('../views/SavedView.vue') },
    { path: '/profile', name: 'profile', meta: { private: true }, component: () => import('../views/ProfileView.vue') },
    { path: '/login', name: 'login', component: authView },
    { path: '/register', name: 'register', component: authView },
    { path: '/:other(.*)*', redirect: '/workouts' }
  ],
  scrollBehavior: (to, from) => to.path === from.path ? false : { top: 0 }
})

router.beforeEach(to => {
  if (to.meta.private && !user.value) return { name: 'login', query: { next: to.fullPath } }
  if (user.value && ['login', 'register'].includes(to.name)) return '/profile'
})

export default router
