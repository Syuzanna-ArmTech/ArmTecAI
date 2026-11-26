'use client';

import dynamic from 'next/dynamic';

// A client boundary is required for Next 15 to split conditionally used client
// components. Keep SSR enabled so public content and SEO remain available.
export const AcademyPage = dynamic(() => import('./learning/Academy').then((m) => m.AcademyPage));
export const AcademyStaff = dynamic(() => import('./learning/AcademyStaff').then((m) => m.AcademyStaff));
export const ProgrammingQuizAdmin = dynamic(() => import('./tests/ProgrammingQuizAdmin').then((m) => m.ProgrammingQuizAdmin));
export const AuthForm = dynamic(() => import('./AuthForm').then((m) => m.AuthForm));
export const PublicPage = dynamic(() => import('./PublicPage').then((m) => m.PublicPage));
export const DataView = dynamic(() => import('./DataView').then((m) => m.DataView));
export const TaskWorkspace = dynamic(() => import('./TaskWorkspace').then((m) => m.TaskWorkspace));
export const TaskForm = dynamic(() => import('./TaskForm').then((m) => m.TaskForm));
export const CourseCatalog = dynamic(() => import('./learning/CourseCatalog').then((m) => m.CourseCatalog));
export const SampleCoursePage = dynamic(() => import('./learning/LearningPages').then((m) => m.SampleCoursePage));
export const SampleLessonPage = dynamic(() => import('./learning/LearningPages').then((m) => m.SampleLessonPage));
