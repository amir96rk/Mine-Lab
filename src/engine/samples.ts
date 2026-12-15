
/*
 * Sample corpora for trying the tool. All texts are short, made-up examples
 * written for this tool (not real reviews, articles, or student work).
 */

import type { Doc } from "./types";

export interface Sample { key: string; label: string; note: string; docs: Doc[] }
export const SAMPLES: Sample[] = [
  {
    key: 'telehealth',
    label: 'Telehealth app reviews (good for sentiment)',
    note: 'Six invented app-store reviews of a telehealth app, mixed in tone.',
    docs: [
      {
        id: 'review_1',
        title: 'Review 1 (5 stars)',
        text: `Excellent app. I booked a video visit in five minutes and the doctor was kind, patient and very thorough.
The prescription was sent to my pharmacy before the call even ended. Honestly the most convenient care I have had in years.
I would recommend it to anyone who hates waiting rooms.`,
      },
      {
        id: 'review_2',
        title: 'Review 2 (1 star)',
        text: `Terrible experience. The video kept freezing and the call dropped three times.
I waited forty minutes for a doctor and then the app crashed. Support was unhelpful and rude.
I was charged anyway. Frustrating and a complete waste of money.`,
      },
      {
        id: 'review_3',
        title: 'Review 3 (3 stars)',
        text: `The doctor was helpful and answered my questions, but the app itself is confusing.
Finding my lab results took forever and the reminders are annoying.
Good care, poor design. I hope the next update makes it simpler.`,
      },
      {
        id: 'review_4',
        title: 'Review 4 (5 stars)',
        text: `I live two hours from the nearest clinic, so this app is a relief.
My therapist is warm, respectful and always on time. Sessions feel safe and private.
I feel healthier and less anxious than I did a year ago. Thank you!`,
      },
      {
        id: 'review_5',
        title: 'Review 5 (2 stars)',
        text: `Expensive for what you get. The visit was rushed and the doctor seemed tired.
I had to repeat my symptoms twice because the notes were wrong.
Not terrible, but disappointing. I will probably go back to my local clinic.`,
      },
      {
        id: 'review_6',
        title: 'Review 6 (4 stars)',
        text: `Fast, simple and reliable. The pediatric visit for my daughter's fever was reassuring.
The nurse explained everything clearly and followed up the next day.
One star off because the billing page is still unclear.`,
      },
    ],
  },
  {
    key: 'health-news',
    label: 'Health news briefs (good for tf-idf)',
    note: 'Three invented news briefs on different topics, so each has its own distinctive words.',
    docs: [
      {
        id: 'sleep',
        title: 'Sleep and teenagers',
        text: `A new survey of high school students found that most teenagers sleep less than eight hours on school nights.
Researchers linked short sleep to lower grades, more anxiety, and more caffeine use.
Students who kept phones out of the bedroom slept about forty minutes longer.
Sleep experts recommend later school start times, a regular bedtime, and dim screens in the hour before sleep.
Parents can help by keeping weekend sleep schedules close to weekday schedules.`,
      },
      {
        id: 'nutrition',
        title: 'Ultra-processed food',
        text: `A large nutrition study followed adults for ten years and recorded the food they ate.
People who ate the most ultra-processed food, such as packaged snacks, sugary drinks and instant noodles, had a higher risk of heart disease.
Researchers say the study shows an association, not proof that processed food causes disease.
Dietitians suggest simple food swaps: water instead of sugary soda, fruit instead of candy, and cooking fresh food at home.
Reading food labels for added sugar and salt also helps.`,
      },
      {
        id: 'vaccines',
        title: 'Flu vaccine season',
        text: `Health officials urged adults and children to get a flu vaccine before winter.
This season's vaccine targets the strains expected to spread most widely.
Officials said the vaccine lowers the risk of hospital stays, especially for older adults and people with asthma or diabetes.
Pharmacies and clinics are offering the vaccine without an appointment.
Side effects such as a sore arm or mild fever usually pass within a day or two.`,
      },
    ],
  },
  {
    key: 'forum',
    label: 'Student health forum posts (good for topic models)',
    note: '32 invented one- or two-sentence forum posts on four themes: sleep, diet, exercise and stress. Try LDA with k = 4, or BERTopic on documents.',
    docs: [
      {
            "id": "post_01",
            "title": "Post 1 (sleep)",
            "text": "I can't fall asleep before 2 am and then I sleep through my morning classes."
      },
      {
            "id": "post_02",
            "title": "Post 2 (sleep)",
            "text": "Does using my phone in bed really make insomnia worse, or is that a myth?"
      },
      {
            "id": "post_03",
            "title": "Post 3 (sleep)",
            "text": "My roommate snores so loudly that I wake up tired every single morning."
      },
      {
            "id": "post_04",
            "title": "Post 4 (sleep)",
            "text": "How many hours of sleep do college students actually need to focus in lectures?"
      },
      {
            "id": "post_05",
            "title": "Post 5 (sleep)",
            "text": "Naps in the afternoon leave me groggy, but without them I crash by dinner."
      },
      {
            "id": "post_06",
            "title": "Post 6 (sleep)",
            "text": "Melatonin helped me sleep on a long flight. Is it safe to take every night?"
      },
      {
            "id": "post_07",
            "title": "Post 7 (sleep)",
            "text": "I keep waking up at 4 am with my heart racing and cannot get back to sleep."
      },
      {
            "id": "post_08",
            "title": "Post 8 (sleep)",
            "text": "A dark, cool bedroom and no coffee after lunch fixed my sleep schedule."
      },
      {
            "id": "post_09",
            "title": "Post 9 (diet)",
            "text": "Is it bad to skip breakfast if I eat a big lunch and a healthy dinner?"
      },
      {
            "id": "post_10",
            "title": "Post 10 (diet)",
            "text": "The dining hall pizza is cheap but I feel sluggish after eating it every day."
      },
      {
            "id": "post_11",
            "title": "Post 11 (diet)",
            "text": "How much protein do I need if I am vegetarian and lift weights twice a week?"
      },
      {
            "id": "post_12",
            "title": "Post 12 (diet)",
            "text": "Energy drinks get me through exams but my stomach hurts after two cans."
      },
      {
            "id": "post_13",
            "title": "Post 13 (diet)",
            "text": "Meal prepping rice, beans and vegetables on Sunday saved me money and time."
      },
      {
            "id": "post_14",
            "title": "Post 14 (diet)",
            "text": "I crave sugar at night. Are fruit and yogurt a better snack than candy?"
      },
      {
            "id": "post_15",
            "title": "Post 15 (diet)",
            "text": "My doctor said my iron is low and told me to eat more spinach and lentils."
      },
      {
            "id": "post_16",
            "title": "Post 16 (diet)",
            "text": "Do vitamins and supplements matter if I already eat a balanced diet?"
      },
      {
            "id": "post_17",
            "title": "Post 17 (exercise)",
            "text": "I started running three times a week and my knees hurt after five kilometres."
      },
      {
            "id": "post_18",
            "title": "Post 18 (exercise)",
            "text": "Is a twenty minute workout at the campus gym enough to stay fit?"
      },
      {
            "id": "post_19",
            "title": "Post 19 (exercise)",
            "text": "Yoga classes helped my back pain more than the stretching video did."
      },
      {
            "id": "post_20",
            "title": "Post 20 (exercise)",
            "text": "I want to build muscle. Should I do cardio before or after lifting weights?"
      },
      {
            "id": "post_21",
            "title": "Post 21 (exercise)",
            "text": "Walking to class instead of taking the bus adds eight thousand steps a day."
      },
      {
            "id": "post_22",
            "title": "Post 22 (exercise)",
            "text": "My swimming coach says rest days are as important as training days."
      },
      {
            "id": "post_23",
            "title": "Post 23 (exercise)",
            "text": "How do I stay motivated to exercise when the weather is cold and dark?"
      },
      {
            "id": "post_24",
            "title": "Post 24 (exercise)",
            "text": "Cycling to work burns calories and I arrive with more energy than driving."
      },
      {
            "id": "post_25",
            "title": "Post 25 (stress)",
            "text": "Final exams make me so anxious that I cannot concentrate while studying."
      },
      {
            "id": "post_26",
            "title": "Post 26 (stress)",
            "text": "Talking to a counselor at the student health center helped my anxiety a lot."
      },
      {
            "id": "post_27",
            "title": "Post 27 (stress)",
            "text": "I feel lonely since moving away from my family and friends for university."
      },
      {
            "id": "post_28",
            "title": "Post 28 (stress)",
            "text": "Breathing exercises and short walks calm me down before a presentation."
      },
      {
            "id": "post_29",
            "title": "Post 29 (stress)",
            "text": "Juggling a part-time job and full course load is burning me out."
      },
      {
            "id": "post_30",
            "title": "Post 30 (stress)",
            "text": "Is it normal to feel sad and unmotivated for weeks at the start of winter?"
      },
      {
            "id": "post_31",
            "title": "Post 31 (stress)",
            "text": "Journaling every night helps me notice what makes me stressed and worried."
      },
      {
            "id": "post_32",
            "title": "Post 32 (stress)",
            "text": "My therapist suggested limiting social media because comparison makes me anxious."
      }
    ],
  },
];
