# User survey: Ontology assistant

Short post-session questionnaire for the end of the software project *Support for ontology design with an assistant and integration with Dataspecer*. It is filled in by each participant right after the test session described in [user-testing-instructions.md](user-testing-instructions.md). It starts with the standard System Usability Scale, followed by six questions about the modelling workflow, two background questions and two open questions. Expected length: about 5 minutes. Participants fill it in as a Google Form with these questions.

---

## Introduction for participants

> Thank you for trying the ontology assistant. This short questionnaire asks about your experience **during today's session**. It takes about 5 minutes.
>
> There are no right or wrong answers. The aim is to find out what works and what does not, so critical answers are just as useful as positive ones. Your answers are anonymous and will only be reported in aggregate in the software project documentation and the related master thesis.

---

## Part A: System Usability Scale

For each statement, select how much you agree or disagree with it, based on today's session. Answer quickly with your first impression. If you cannot answer a statement, select the middle option (3). Read each statement carefully, because some are positive and some are negative.

Scale for every statement: 1 = Strongly disagree … 5 = Strongly agree

**A1.** I think that I would like to use the assistant frequently.

**A2.** I found the assistant unnecessarily complex.

**A3.** I thought the assistant was easy to use.

**A4.** I think that I would need the support of a technical person to be able to use the assistant.

**A5.** I found the various functions in the assistant were well integrated.

**A6.** I thought there was too much inconsistency in the assistant.

**A7.** I would imagine that most people would learn to use the assistant very quickly.

**A8.** I found the assistant very cumbersome to use.

**A9.** I felt very confident using the assistant.

**A10.** I needed to learn a lot of things before I could get going with the assistant.

---

## Part B: Today's session

**B1.** How easy or difficult was it to know what to do next at each step of the workflow (Domain map → Directions → Prepare changes → Review changes → Export)?

- Very difficult
- Somewhat difficult
- Neither easy nor difficult
- Somewhat easy
- Very easy

**B2.** How often did the proposed classes, attributes and relationships correspond to what is actually in the source document?

- Never
- Rarely
- About half of the time
- Most of the time
- Always

**B3.** How useful were the changes proposed by the assistant for building your vocabulary?

- Not at all useful
- Slightly useful
- Somewhat useful
- Very useful
- Extremely useful

**B4.** How much control did you feel you had over which changes were finalized into the vocabulary?

- None at all
- A little
- A moderate amount
- A lot
- Complete control

**B5.** After you rejected a change or saved a reason as project guidance, how often did the next proposals take your feedback into account?

- Never
- Rarely
- About half of the time
- Most of the time
- Always
- I could not tell
- I did not reject any change or save any guidance

**B6.** Which **one** part of the assistant needs the most improvement?

- Project setup (attaching documents)
- Domain map
- Directions
- Prepare changes
- Review changes
- Project guidance
- Export and synchronisation with Dataspecer

---

## Part C: About you

**C1.** Which of the following best describes your role?

- Ontology or vocabulary designer
- Domain expert (e.g. law, public administration)
- Software developer
- Other: ________

**C2.** Before today, how much experience did you have with designing ontologies or vocabularies?

- None
- A little
- A moderate amount
- A lot

---

## Part D: Open questions (optional)

**D1.** What, if anything, was the most confusing or frustrating moment of the session?

> ____________________________________________

**D2.** If you could change one thing about the assistant, what would it be?

> ____________________________________________

---

## Notes for the researcher (not shown to participants)

### Mapping of questions to objectives

| Objective | Questions |
| --- | --- |
| Overall usability, comparable with other studies | A1–A10 (SUS score) |
| Clarity of the workflow | B1 |
| Quality and usefulness of proposals | B2, B3 |
| Human control and effect of feedback | B4, B5 |
| Priorities for further development | B6, D1, D2 |
| Participant background (for interpreting answers) | C1, C2 |

### SUS scoring

1. Convert each answer to a value from 1 to 5.
2. For odd items (A1, A3, A5, A7, A9), subtract 1 from the value.
3. For even items (A2, A4, A6, A8, A10), subtract the value from 5.
4. Add the ten results and multiply the sum by 2.5. The SUS score ranges from 0 to 100.

A score of about 68 is the average across published SUS studies (Sauro, 2011). With a small number of participants, report each participant's score together with the median, not only the mean. The score is not a percentage and the individual items should not be interpreted on their own (Brooke, 1996; Lewis, 2018).

### Design decisions

- **SUS first and unchanged.** The SUS is placed at the start, so the overall impression is recorded before the specific questions can influence it. The wording is the original by Brooke (1996), with "the system" replaced by "the assistant", which is a common and accepted adaptation (Lewis, 2018). The original alternating positive and negative statements are kept so that scores remain comparable with published benchmarks. The introduction asks respondents to read each statement carefully, because the alternation causes some misreading (Sauro & Lewis, 2011).
- **No questions that duplicate SUS.** Overall ease of use, satisfaction and likelihood of future use are covered by SUS items A1, A3 and A9, so the separate questions about them were removed. Part B asks only about things SUS does not cover: the workflow, the quality of proposals, control and the effect of feedback.
- **Direct ratings outside SUS.** Questions in Part B place the assistant directly on one dimension instead of asking for agreement with a statement. Agree/disagree items add an extra mental step and invite acquiescence, the tendency to agree regardless of content (Fowler & Cosenza, 2009; Schaeffer & Presser, 2003).
- **Five fully labelled categories in Part B.** Labelling every category, not just the endpoints, gives more reliable answers (Fowler & Cosenza, 2009). B1 is bipolar and keeps a labelled middle category; B3 and B4 are unipolar and run from "not at all" to "extremely" or "complete".
- **No branching.** B5 includes the option *I did not reject any change or save any guidance* instead of a separate filter question, which keeps the form linear and shorter while still not forcing a rating of something the respondent did not experience (Schaeffer & Presser, 2003).
- **Background at the end.** Background questions are easy to answer and do not depend on the session, so they come after the questions about the experience.
- **Fixed reference period and familiar vocabulary.** All ratings refer to "today's session", and parts of the assistant are named with the labels used in the user interface, so that all respondents rate the same thing.
- **Reducing social desirability.** Participants are likely to know the developer. The introduction says that critical answers are equally useful and that responses are anonymous, and the survey is self-administered in Google Forms rather than asked in person (Fowler & Cosenza, 2009).

### Administration and analysis

1. **Pretest** the questionnaire with one person from the research group in a short cognitive interview: after each question, ask what they understood by it and how they chose the answer. Fix questions that are understood differently than intended.
2. All participants follow the same steps and defaults from [user-testing-instructions.md](user-testing-instructions.md), so the answers refer to a comparable experience.
3. Give the questionnaire **immediately after** the session, before any discussion with the participant.
4. Report the SUS score per participant and the median. For Part B, **report the distribution of answers** (counts per category) rather than means, and compare parts of the workflow with each other instead of making absolute statements such as "users are satisfied" (Fowler & Cosenza, 2009).
5. Group the open answers (D1, D2) by the part of the assistant they refer to and use them to explain the answers to B6.

### References

- Brooke, J. (1996). SUS: A "quick and dirty" usability scale. In P. W. Jordan, B. Thomas, B. A. Weerdmeester, & I. L. McClelland (Eds.), *Usability Evaluation in Industry* (pp. 189–194). Taylor & Francis.
- Fowler, F. J., Jr., & Cosenza, C. (2009). Design and evaluation of survey questions. In L. Bickman & D. J. Rog (Eds.), *The SAGE Handbook of Applied Social Research Methods* (2nd ed., Chapter 12). SAGE.
- Lewis, J. R. (2018). The System Usability Scale: Past, present, and future. *International Journal of Human–Computer Interaction, 34*(7), 577–590. https://doi.org/10.1080/10447318.2018.1455307
- Sauro, J. (2011). *A Practical Guide to the System Usability Scale: Background, Benchmarks & Best Practices*. Measuring Usability LLC.
- Sauro, J., & Lewis, J. R. (2011). When designing usability questionnaires, does it hurt to be positive? In *Proceedings of the SIGCHI Conference on Human Factors in Computing Systems* (pp. 2215–2224). ACM. https://doi.org/10.1145/1978942.1979266
- Schaeffer, N. C., & Presser, S. (2003). The science of asking questions. *Annual Review of Sociology, 29*, 65–88. https://doi.org/10.1146/annurev.soc.29.110702.110112
