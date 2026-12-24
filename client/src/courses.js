// The two courses, Learn Go and Learn DSA, use the same pages. Everything that differs between them is here.
import { createElement } from 'react';
import { fetchCourse, fetchDsaCourse, fetchDsaLesson, fetchLesson } from './api.js';
import { useDone, useDsaDone } from './courseMarks.js';
import { dsaHref, dsaLessonHref, learnHref, lessonHref } from './router.js';

const go = {
  href: learnHref,
  lessonHref,
  fetchList: fetchCourse,
  fetchLesson,
  useDone,
  title: 'Learn Go',
  subtitle: 'For people who have never programmed. Start at lesson 1 and go down the list.',
  // the paragraphs of the start card
  intro: (lessons) => {
    const install = lessons.find((l) => l.id === 'your-computer');
    const firstConcept = lessons.find((l) => l.concept);
    return [
      `You need a browser.${install ? ` You install Go in lesson ${install.number}.` : ''}`,
      'In each lesson you read a small program, guess what it prints, watch it run, type it yourself and solve one small task.',
      ...(firstConcept ? [`From lesson ${firstConcept.number} on, you step through bigger programs: first with tests, then with goroutines.`] : []),
    ];
  },
  problemsText: 'You now know all the Go in these solutions (if a problem has two, in the first one). Try to solve one yourself before you open the approach and the solution.',
};

const dsa = {
  href: dsaHref,
  lessonHref: dsaLessonHref,
  fetchList: fetchDsaCourse,
  fetchLesson: fetchDsaLesson,
  useDone: useDsaDone,
  title: 'Learn DSA',
  subtitle: 'DSA means data structures and algorithms: ways to store things, and ways to solve problems with them. Start at lesson 1.',
  intro: () => [
    ['You need some Go first: stages 1 to 3 of ', createElement('a', { key: 'go', href: learnHref, className: 'text-now underline' }, 'Learn Go'), '.'],
    'In each lesson you read a small program, watch it run and count its steps. From stage 2 on, a lesson ends with a real problem to solve.',
  ],
  problemsText: 'These problems use what this stage taught. Try to solve one yourself before you open the approach and the solution.',
};

const COURSES = { go, dsa };

/** The course of an outline, a lesson or a route ({ course: 'go' | 'dsa' }). Go when it says nothing else. */
export const courseOf = (x) => (x?.course === 'dsa' ? COURSES.dsa : COURSES.go);
