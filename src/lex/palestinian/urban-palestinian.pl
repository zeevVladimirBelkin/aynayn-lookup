% SPDX-License-Identifier: CPAL-1.0
%
% The contents of this file are subject to the Common Public Attribution
% License Version 1.0 (the “License”); you may not use this file except in
% compliance with the License. You may obtain a copy of the License at
% https://opensource.org/license/CPAL-1.0. The License is based on the Mozilla
% Public License Version 1.1 but Sections 14 and 15 have been added to cover
% use of software over a computer network and provide for limited attribution
% for the Original Developer.
% In addition, Exhibit A has been modified to be consistent with Exhibit B.
%
% Software distributed under the License is distributed on an “AS IS” basis,
% WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License for
% the specific language governing rights and limitations under the License.
%
% The Original Code is AynAyn Lookup.
% The Initial Developer of the Original Code is Zeev Belkin. All portions of
% the code written by Zeev Belkin are Copyright (c) 2009, 2010, 2011, 2026
% Zeev Belkin. All Rights Reserved.
%
% Urban Palestinian pronunciation rules for AynAyn.
% Lexical facts are deliberately conservative; the runtime supplies token,
% point, article and morphology facts from the existing MSA analysis.
% Maknuune-derived suffix forms are listed below under its CC BY-SA notice.

% Core inherited consonant reflexes and learned-form exceptions.
consonant_reflex("ق", "ق", "ʾ").
consonant_reflex("ذ", "د", "d").
consonant_reflex("ظ", "ظ", "ḍ").
inherited_stem("قلب").
inherited_stem("قمر").
inherited_stem("قال").
inherited_stem("قهوة").
inherited_stem("فوق").
inherited_stem("قدس").
inherited_stem("وقت").
inherited_stem("قريب").
inherited_stem("قديم").
inherited_stem("طريق").
inherited_stem("ذهب").
inherited_stem("ثاني").
inherited_stem("ثلاثة").
inherited_stem("ثعلب").
inherited_stem("كثير").
inherited_stem("هذا").
inherited_stem("هذه").
inherited_stem("ظل").
consonant_exception("ثقافة", "ث", "س", "s").
consonant_exception("كثير", "ث", "ت", "t").
consonant_exception("ذكي", "ذ", "ز", "z").
consonant_exception("نظام", "ظ", "ظ", "ẓ").
consonant_exception("ظروف", "ظ", "ظ", "ẓ").
consonant_exception_for(Stem, Letter) :- consonant_exception(Stem, Letter, Output, Latin).

% Diphthong and monophthong inventories.
diphthong_stem("بيت").
diphthong_stem("يوم").
diphthong_stem("فوق").
diphthong_stem("عين").
diphthong_stem("ليل").
diphthong_stem("كيف").
diphthong_stem("وين").
diphthong_stem("لون").
diphthong_stem("صوت").
explicit_monophthong_stem("بيت").
explicit_monophthong_stem("يوم").
explicit_monophthong_stem("فوق").
explicit_monophthong_stem("ليل").
explicit_monophthong_stem("كيف").
explicit_monophthong_stem("لون").
explicit_monophthong_stem("صوت").

% Feminine imala: lexical gates, exceptions and productive front environments.
imala_stem("مدرسة").
imala_stem("غرفة").
imala_stem("ثلاثة").
imala_stem("جميلة").
imala_stem("كبيرة").
imala_stem("صغيرة").
imala_stem("مدينة").
imala_stem("قهوة").
imala_stem("جزيرة").
imala_stem("جديدة").
imala_stem("قديمة").
imala_stem("طويلة").
imala_stem("لطيفة").
imala_stem("سهلة").
imala_stem("صعبة").
imala_stem("حلوة").
imala_stem("مكتبة").
imala_stem("حبة").
imala_stem("حكاية").
imala_stem("مجلة").
imala_stem("كتابة").
imala_exception("هبة").
imala_exception("صفة").
imala_exception("سيارة").
front_consonant("ب").
front_consonant("ت").
front_consonant("ث").
front_consonant("ج").
front_consonant("د").
front_consonant("ذ").
front_consonant("ز").
front_consonant("س").
front_consonant("ش").
front_consonant("ف").
front_consonant("ك").
front_consonant("ل").
front_consonant("م").
front_consonant("ن").
front_consonant("ي").

% Maknuune-informed feminine-vowel environments. Morphological and lexical
% evidence can establish vowel quality independently of construct state.
imala_trigger("ب").
imala_trigger("ت").
imala_trigger("ث").
imala_trigger("ج").
imala_trigger("د").
imala_trigger("ذ").
imala_trigger("ز").
imala_trigger("س").
imala_trigger("ش").
imala_trigger("ف").
imala_trigger("ك").
imala_trigger("ل").
imala_trigger("م").
imala_trigger("ن").
imala_trigger("ي").
imala_blocker("ح").
imala_blocker("خ").
imala_blocker("ع").
imala_blocker("غ").
imala_blocker("ق").
imala_blocker("ص").
imala_blocker("ض").
imala_blocker("ط").
imala_blocker("ظ").
imala_blocker("ه").
imala_blocker("ء").
feminine_lexical_vowel("أكلة", "a").
feminine_lexical_vowel("لمبة", "a").

% CAPHI++ supports these as Palestinian diphthong families; ambiguous
% morphology or unpointed glide positions must not be generalized.
lexical_diphthong("بيت", "ay").
lexical_diphthong("عين", "ay").
lexical_diphthong("ليل", "ay").
lexical_diphthong("كيف", "ay").
lexical_diphthong("وين", "ay").
lexical_diphthong("يوم", "aw").
lexical_diphthong("فوق", "aw").
lexical_diphthong("لون", "aw").
lexical_diphthong("صوت", "aw").

% Lexical short /e/ and short /o/ spellings.
short_e_stem("لازم", 2).
short_e_stem("كاتب", 2).
short_e_stem("واحد", 2).
short_e_stem("صاحب", 2).
final_short_o_stem("أخو").
final_short_o_stem("ألمنيو").
final_short_o_stem("بدو").
final_short_o_stem("بيرو").
final_short_o_stem("خريستو").
final_short_o_stem("ساكو").
final_short_o_stem("سبيرتو").
final_short_o_stem("هرعيتو").
medial_short_o_stem("دولار", 0, 1).

% Arabic sun letters. The renderer still owns orthographic realization.
sun_letter("ت").
sun_letter("ث").
sun_letter("د").
sun_letter("ذ").
sun_letter("ر").
sun_letter("ز").
sun_letter("س").
sun_letter("ش").
sun_letter("ص").
sun_letter("ض").
sun_letter("ط").
sun_letter("ظ").
sun_letter("ل").
sun_letter("ن").
moon_letter("ا").
moon_letter("ب").
moon_letter("ج").
moon_letter("ح").
moon_letter("خ").
moon_letter("ع").
moon_letter("غ").
moon_letter("ف").
moon_letter("ق").
moon_letter("ك").
moon_letter("م").
moon_letter("ه").
moon_letter("و").
moon_letter("ي").

nominal_pos("noun").
nominal_pos("adjective").
nominal_pos("participle").

analysis_exists :- analysis(Unused1, Unused2, Unused3, Unused4, Unused5, Unused6, Unused7, Unused8, Unused9, Unused10, Unused11, Unused12).

% Per-mark MSA provenance. A deterministic phonetic rule may rely only on
% source harakat or the unconditional first stage, never a model-only guess.
reliable_vowel(P, V) :- vowel_source(P, V, "original").
reliable_vowel(P, V) :- vowel_source(P, V, "unconditional").
% Statistical marks are admitted only when their calibrated support reaches
% the same threshold used by the MSA restoration filter.
reliable_vowel(P, V) :- high_confidence_vowel(P, V).
computed_vowel(P, V) :- vowel_source(P, V, "statistical").
computed_vowel(P, V) :- vowel_source(P, V, "predicted").
computed_vowel(P, V) :- vowel_source(P, V, "rawi_confirmed").
computed_vowel(P, V) :- vowel_source(P, V, "rawi_unfiltered").
reliable_sukun(P) :- sukun_source(P, "original").
reliable_sukun(P) :- sukun_source(P, "unconditional").
computed_sukun(P) :- sukun_source(P, "statistical").
computed_sukun(P) :- sukun_source(P, "predicted").
computed_sukun(P) :- sukun_source(P, "rawi_confirmed").
computed_sukun(P) :- sukun_source(P, "rawi_unfiltered").
unambiguous_vowel(P, "a") :- reliable_vowel(P, "a"), not reliable_vowel(P, "i"), not reliable_vowel(P, "u").
unambiguous_vowel(P, "i") :- reliable_vowel(P, "i"), not reliable_vowel(P, "a"), not reliable_vowel(P, "u").
unambiguous_vowel(P, "u") :- reliable_vowel(P, "u"), not reliable_vowel(P, "a"), not reliable_vowel(P, "i").

valid_absolute_state_analysis(Id) :- analysis_state(Id, "definite").
valid_absolute_state_analysis(Id) :- analysis_state(Id, "indefinite").
invalid_absolute_state_analysis :-
    analysis(Id, Unused1, Unused2, Unused3, Unused4, Unused5, Unused6, Unused7, Unused8, Unused9, Unused10, Unused11),
    not valid_absolute_state_analysis(Id).
absolute_state :- syntax_absolute_state.
absolute_state :- analysis_exists, not invalid_absolute_state_analysis,
    not syntax_construct_state, not syntax_ambiguous_state, not syntax_unknown_state.
valid_construct_state_analysis(Id) :- analysis_state(Id, "construct").
invalid_construct_state_analysis :-
    analysis(Id, Unused12, Unused13, Unused14, Unused15, Unused16, Unused17, Unused18, Unused19, Unused20, Unused21, Unused22),
    not valid_construct_state_analysis(Id).
construct_state :- analysis_exists, not invalid_construct_state_analysis,
    not syntax_absolute_state, not syntax_ambiguous_state, not syntax_unknown_state.
construct_state :- syntax_construct_state.
ta_marbuta_state(P, "never") :-
    last(P), token(P, "ة"), ta_marbuta_system("invariant-h").
ta_marbuta_state(P, "pronounced") :-
    last(P), token(P, "ة"), ta_marbuta_system("alternating"), construct_state.
ta_marbuta_state(P, "silent") :-
    last(P), token(P, "ة"), ta_marbuta_system("alternating"), absolute_state.

lemma_candidate(Lemma) :- analysis_lemma(Id, Lemma).
invalid_lemma_analysis(Lemma) :-
    lemma_candidate(Lemma), analysis(Id, Unused23, Unused24, Unused25, Unused26, Unused27, Unused28, Unused29, Unused30, Unused31, Unused32, Unused33),
    not analysis_lemma(Id, Lemma).
confirmed_lemma(Lemma) :- lemma_candidate(Lemma), not invalid_lemma_analysis(Lemma).
stem_candidate(Stem) :- analysis_stem(Id, Stem).
invalid_stem_analysis(Stem) :-
    stem_candidate(Stem), stem_candidate(OtherStem), OtherStem \= Stem.
confirmed_stem(Stem) :- stem_candidate(Stem), not invalid_stem_analysis(Stem).
stem(Stem) :- confirmed_stem(Stem).

valid_regular_feminine_ending_analysis(Id) :-
    analysis(Id, Pos, "feminine", "singular", Unused34, Unused35, Unused36, "none", Unused37, Unused38, Unused39, Unused40),
    nominal_pos(Pos).
invalid_regular_feminine_ending_analysis :-
    analysis(Id, Unused41, Unused42, Unused43, Unused44, Unused45, Unused46, Unused47, Unused48, Unused49, Unused50, Unused51),
    not valid_regular_feminine_ending_analysis(Id).
confirmed_regular_feminine_ending :- analysis_exists, not invalid_regular_feminine_ending_analysis.
regular_feminine_ending :- confirmed_regular_feminine_ending.
regular_feminine_ending :- no_analyses, last(P), token(P, "ة").

valid_masculine_possessive_analysis(Id) :-
    analysis(Id, Pos, Unused52, Unused53, Unused54, Unused55, Unused56, "ه", Unused57, Unused58, Unused59, Unused60),
    nominal_pos(Pos).
invalid_masculine_possessive_analysis :-
    analysis(Id, Unused61, Unused62, Unused63, Unused64, Unused65, Unused66, Unused67, Unused68, Unused69, Unused70, Unused71),
    not valid_masculine_possessive_analysis(Id).
confirmed_3ms_suffix :- analysis_exists, not invalid_masculine_possessive_analysis.

valid_regular_feminine_analysis(Id) :-
    analysis(Id, Pos, "feminine", "singular", "nisba", RootExists, RootStartsWaw, "none", Unused13, Unused14, Unused15, Unused16),
    nominal_pos(Pos).
valid_regular_feminine_analysis(Id) :-
    analysis(Id, Pos, "feminine", "singular", "participle", true, false, "none", Unused17, Unused18, Unused19, Unused20),
    nominal_pos(Pos).
valid_regular_feminine_analysis(Id) :-
    analysis(Id, Pos, "feminine", "singular", "place", true, false, "none", Unused21, Unused22, Unused23, Unused24),
    nominal_pos(Pos).
invalid_regular_feminine_analysis :-
    analysis(Id, Unused25, Unused26, Unused27, Unused28, Unused29, Unused30, Unused31, Unused32, Unused33, Unused34, Unused35),
    not valid_regular_feminine_analysis(Id).
regular_feminine :- analysis_exists, not invalid_regular_feminine_analysis.

valid_nominal_case_analysis(Id) :-
    analysis(Id, Pos, Unused36, Unused37, Unused38, Unused39, Unused40, "none", true, true, Unused41, Unused42),
    nominal_pos(Pos).
invalid_nominal_case_analysis :-
    analysis(Id, Unused43, Unused44, Unused45, Unused46, Unused47, Unused48, Unused49, Unused50, Unused51, Unused52, Unused53),
    not valid_nominal_case_analysis(Id).
nominal_case :- analysis_exists, not invalid_nominal_case_analysis.

valid_perfect_3ms_analysis(Id) :-
    analysis(Id, "verb", "masculine", "singular", Unused54, Unused55, Unused56, "none", Unused57, Unused58, "perfect", "3").
invalid_perfect_3ms_analysis :-
    analysis(Id, Unused59, Unused60, Unused61, Unused62, Unused63, Unused64, Unused65, Unused66, Unused67, Unused68, Unused69),
    not valid_perfect_3ms_analysis(Id).
perfect_3ms :- analysis_exists, not invalid_perfect_3ms_analysis.

masculine_possessive :- confirmed_3ms_suffix.
masculine_possessive :- word(Word), masculine_possessive_form(Word).

fallback_article(0) :- candidate_article, fallback_stem(Stem),
    token(0, "ا"), token(1, "ل"), token(2, Letter), moon_letter(Letter),
    imala_stem(Stem).
fallback_article(0) :- candidate_article, fallback_stem(Stem),
    token(0, "ا"), token(1, "ل"), token(2, Letter), moon_letter(Letter),
    common_article_noun(Stem).
fallback_article_found :- fallback_article(P).
article(unprefixed, P) :- fallback_article(P).

stem(Stem) :- base_stem(Stem), not fallback_article_found, not masculine_possessive.
stem(Stem) :- base_stem_without_suffix(Stem), not fallback_article_found, masculine_possessive.
stem(Stem) :- fallback_stem(Stem), fallback_article_found, not masculine_possessive.
stem(Stem) :- fallback_stem_without_suffix(Stem), fallback_article_found, masculine_possessive.
stem_position(Relative, Position) :- base_stem_position(Relative, Position), not fallback_article_found.
stem_position(Relative, Position) :- fallback_stem_position(Relative, Position), fallback_article_found.


article_nominal :- article(unprefixed, Unused81), regular_feminine.
article_nominal :- article(unprefixed, Unused82), no_analyses, stem(Stem), imala_stem(Stem).
article_nominal :- article(unprefixed, Unused83), no_analyses, stem(Stem), common_article_noun(Stem).
common_article_noun("ولد").
common_article_noun("بيت").
common_article_noun("يوم").
common_article_noun("قلب").
common_article_noun("قمر").

% Datalog decisions. JS only supplies normalized observations and applies
% the resulting actions to the cloned pronunciation tokens.
consonant_action(P, Letter, Latin, "urban-consonant-reflex") :-
    token(P, Letter), stem_position(Relative, P), stem(Stem), inherited_stem(Stem),
    consonant_reflex(Letter, Unused84, Latin),
    not consonant_exception_for(Stem, Letter).
consonant_action(P, Output, Latin, "urban-consonant-reflex") :-
    token(P, Letter), stem_position(Relative, P), word(Word),
    consonant_exception(Word, Letter, Output, Latin).
consonant_action(P, Output, Latin, "urban-consonant-reflex") :-
    token(P, Letter), stem_position(Relative, P), base_stem(Stem),
    consonant_exception(Stem, Letter, Output, Latin).
consonant_action(P, Output, Latin, "urban-consonant-reflex") :-
    token(P, Letter), stem_position(Relative, P), stem(Stem),
    consonant_exception(Stem, Letter, Output, Latin).
consonant_action(P, "ج", "ž", "urban-jim-zh") :-
    option(jim_as_zh), stem_position(Relative, P), token(P, "ج").

lexical_short_e_action(P) :-
    stem(Stem), short_e_stem(Stem, Relative), stem_position(Relative, P),
    feature(P, single_kasrah), feature(P, no_shadda).

lexical_long_i_action(Owner) :-
    stem("جزيرة"), stem_position(1, Owner), stem_position(2, Mater),
    token(Mater, "ي"), next(Owner, Mater),
    feature(Owner, no_sounding_vowel), feature(Owner, no_sukoon),
    feature(Owner, no_tanwin), feature(Owner, no_shadda),
    feature(Mater, no_sounding_vowel), feature(Mater, no_sukoon),
    feature(Mater, no_shadda), feature(Mater, no_hamza).

confirmed_ay(P, Q) :-
    next(P, Q), token(Q, "ي"), feature(P, single_fatha),
    unambiguous_vowel(P, "a"), feature(Q, sukoon), reliable_sukun(Q),
    feature(Q, no_shadda), feature(Q, no_hamza), feature(Q, no_dead_mother).
confirmed_aw(P, Q) :-
    next(P, Q), token(Q, "و"), feature(P, single_fatha),
    unambiguous_vowel(P, "a"), feature(Q, sukoon), reliable_sukun(Q),
    feature(Q, no_shadda), feature(Q, no_hamza), feature(Q, no_dead_mother).
confirmed_mater(Q) :-
    previous(Q, P), token(Q, "ا"), feature(Q, bare_mater), unambiguous_vowel(P, "a").
confirmed_mater(Q) :-
    previous(Q, P), token(Q, "ي"), feature(Q, bare_mater), unambiguous_vowel(P, "i").
confirmed_mater(Q) :-
    previous(Q, P), token(Q, "و"), feature(Q, bare_mater), unambiguous_vowel(P, "u").

vowel_action(P, "e", "diphthong-monophthongization", "a", true) :-
    stem(Stem), diphthong_stem(Stem), stem_position(Relative, P),
    confirmed_ay(P, Q), next(Q, R).
vowel_action(P, "o", "diphthong-monophthongization", "a", true) :-
    stem(Stem), diphthong_stem(Stem), stem_position(Relative, P),
    confirmed_aw(P, Q), next(Q, R).
vowel_action(P, "e", "diphthong-monophthongization", "i", true) :-
    stem(Stem), explicit_monophthong_stem(Stem), stem_position(Relative, P),
    next(P, Q), token(Q, "ي"), next(Q, R),
    reliable_vowel(P, "i"), confirmed_mater(Q).
vowel_action(P, "o", "diphthong-monophthongization", "u", true) :-
    stem(Stem), explicit_monophthong_stem(Stem), stem_position(Relative, P),
    next(P, Q), token(Q, "و"), next(Q, R),
    reliable_vowel(P, "u"), confirmed_mater(Q).

% R16: restore a lexical glide only when every MSA analysis agrees on its
% lemma and the unpointed carrier is otherwise compatible with that glide.
vowel_action(P, "e", "diphthong-monophthongization", "a", true) :-
    stem(Stem), lexical_diphthong(Stem, "ay"), confirmed_stem(Stem),
    stem_position(Relative, P), next(P, Q), token(Q, "ي"),
    feature(P, single_fatha), unambiguous_vowel(P, "a"),
    feature(Q, bare_mater), feature(Q, no_shadda), feature(Q, no_hamza).
vowel_action(P, "o", "diphthong-monophthongization", "a", true) :-
    stem(Stem), lexical_diphthong(Stem, "aw"), confirmed_stem(Stem),
    stem_position(Relative, P), next(P, Q), token(Q, "و"),
    feature(P, single_fatha), unambiguous_vowel(P, "a"),
    feature(Q, bare_mater), feature(Q, no_shadda), feature(Q, no_hamza).

long_vowel_carrier(P) :-
    previous(P, Owner), token(P, "ا"), feature(P, bare_mater), reliable_vowel(Owner, "a").
long_vowel_carrier(P) :-
    previous(P, Owner), token(P, "ي"), feature(P, bare_mater), reliable_vowel(Owner, "i").
long_vowel_carrier(P) :-
    previous(P, Owner), token(P, "و"), feature(P, bare_mater), reliable_vowel(Owner, "u").

vowel_action(Prev, "o", "masculine-possessive-suffix", "u", false) :-
    masculine_possessive, last(Last), token(Last, "ه"),
    previous(Last, Prev), feature(Last, single_damma), unambiguous_vowel(Last, "u"),
    not long_vowel_carrier(Prev).
vowel_action(Prev, "o", "masculine-possessive-suffix", "", false) :-
    masculine_possessive, last(Last), token(Last, "ه"),
    previous(Last, Prev), feature(Last, no_sounding_vowel), feature(Last, no_sukoon),
    not long_vowel_carrier(Prev).
suffix_action(Last) :-
    masculine_possessive, last(Last), token(Last, "ه"),
    previous(Last, Prev), feature(Last, single_damma), unambiguous_vowel(Last, "u"),
    not long_vowel_carrier(Prev).
suffix_action(Last) :-
    masculine_possessive, last(Last), token(Last, "ه"),
    previous(Last, Prev), feature(Last, no_sounding_vowel), feature(Last, no_sukoon),
    not long_vowel_carrier(Prev).

short_o_owner(P) :- feature(P, single_damma).
short_o_owner(P) :-
    feature(P, no_sounding_vowel), feature(P, no_sukoon),
    feature(P, no_tanwin), feature(P, no_hamza).
short_o_waw(P) :-
    feature(P, no_shadda), feature(P, no_hamza),
    feature(P, no_madda), feature(P, no_madda_above),
    feature(P, no_dead_mother).
short_o_action(Owner, Waw, "final-short-o", "u") :-
    stem(Stem), final_short_o_stem(Stem),
    last(Waw), previous(Waw, Owner), token(Waw, "و"),
    short_o_owner(Owner), short_o_waw(Waw).
short_o_action(Owner, Waw, "final-short-o", "") :-
    stem(Stem), final_short_o_stem(Stem),
    last(Waw), previous(Waw, Owner), token(Waw, "و"),
    feature(Owner, no_sounding_vowel), feature(Owner, no_sukoon),
    feature(Owner, no_tanwin), feature(Owner, no_hamza),
    short_o_waw(Waw).
short_o_action(Owner, Waw, "medial-short-o", "u") :-
    stem(Stem), medial_short_o_stem(Stem, OwnerRelative, WawRelative),
    stem_position(OwnerRelative, Owner), stem_position(WawRelative, Waw),
    token(Waw, "و"), short_o_owner(Owner), short_o_waw(Waw).
short_o_action(Owner, Waw, "medial-short-o", "") :-
    stem(Stem), medial_short_o_stem(Stem, OwnerRelative, WawRelative),
    stem_position(OwnerRelative, Owner), stem_position(WawRelative, Waw),
    token(Waw, "و"),
    feature(Owner, no_sounding_vowel), feature(Owner, no_sukoon),
    feature(Owner, no_tanwin), feature(Owner, no_hamza),
    short_o_waw(Waw).

front_r(Last, Prev) :-
    previous(Last, Prev), token(Prev, "ر"),
    previous(Prev, Yud), token(Yud, "ي"),
    previous(Yud, Owner), feature(Owner, single_kasrah),
    feature(Yud, no_shadda), feature(Yud, no_sounding_vowel),
    feature(Yud, no_hamza).
front_r(Last, Prev) :-
    previous(Last, Prev), token(Prev, "ر"),
    previous(Prev, Yud), token(Yud, "ي"),
    previous(Yud, Owner), lexical_long_i_action(Owner),
    feature(Yud, no_shadda), feature(Yud, no_sounding_vowel),
    feature(Yud, no_hamza).

lexical_feminine_imala(Prev) :-
    stem(Stem), imala_stem(Stem), not imala_exception(Stem),
    last(Last), token(Last, "ة"), previous(Last, Prev),
    not token(Prev, "ر").
lexical_feminine_imala(Prev) :-
    stem(Stem), imala_stem(Stem), not imala_exception(Stem),
    last(Last), token(Last, "ة"), front_r(Last, Prev).

feminine_suffix_vowel(P, "a") :- feature(P, single_fatha).
feminine_suffix_vowel(P, "i") :- feature(P, single_kasrah).
feminine_suffix_vowel(P, "") :- feature(P, unknown_vowel).

feminine_imala_action(Prev, From) :-
    lexical_feminine_imala(Prev), feminine_suffix_vowel(Prev, From).
feminine_imala_action(Prev, "a") :-
    regular_feminine, stem(Stem), not imala_exception(Stem),
    last(Last), token(Last, "ة"), previous(Last, Prev),
    feature(Prev, single_fatha), previous(Last, Before),
    token(Before, Letter), front_consonant(Letter).
feminine_imala_action(Prev, "i") :-
    regular_feminine, stem(Stem), not imala_exception(Stem),
    last(Last), token(Last, "ة"), previous(Last, Prev),
    feature(Prev, single_kasrah), previous(Last, Before),
    token(Before, Letter), front_consonant(Letter).
feminine_imala_action(Prev, "a") :-
    stem(Stem), not imala_exception(Stem),
    last(Last), token(Last, "ة"), previous(Last, Prev),
    feature(Prev, single_kasrah), previous(Last, Before),
    token(Before, Letter), front_consonant(Letter).
feminine_imala_action(Prev, "i") :-
    stem(Stem), not imala_exception(Stem),
    last(Last), token(Last, "ة"), previous(Last, Prev),
    feature(Prev, single_kasrah), front_r(Last, Prev).

vowel_action(Prev, "e", "feminine-imala", From, false) :-
    feminine_imala_action(Prev, UnusedFrom), vowel(Prev, From),
    unambiguous_vowel(Prev, From), not feminine_lexical_override.
vowel_action(Prev, "e", "feminine-imala", From, false) :-
    lexical_feminine_imala(Prev), feminine_suffix_vowel(Prev, From),
    not feminine_lexical_override.

special_feminine_ara :-
    regular_feminine_ending,
    last(Last), token(Last, "ة"), previous(Last, R), token(R, "ر"),
    previous(R, Alif), token(Alif, "ا"), confirmed_mater(Alif).
special_feminine_ura :-
    regular_feminine_ending,
    last(Last), token(Last, "ة"), previous(Last, R), token(R, "ر"),
    previous(R, Waw), token(Waw, "و"), confirmed_mater(Waw).
% Tāʾ marbūṭa is retained by default. Do not infer deletion from absolute state.
% Any dialect-specific idafa exception must be lexical and independently evidenced.

candidate_vowel(P, "a", "R13") :-
    stem(Stem), feminine_lexical_vowel(Stem, "a"),
    last(Last), token(Last, "ة"), previous(Last, P).
candidate_vowel(P, "a", "R11") :-
    special_feminine_ara,
    last(Last), previous(Last, P), not feminine_lexical_override.
candidate_vowel(P, "a", "R12") :-
    special_feminine_ura,
    last(Last), previous(Last, P), not feminine_lexical_override.
candidate_vowel(P, "e", "R09") :-
    regular_feminine_ending, not special_feminine_ara,
    not special_feminine_ura, not feminine_lexical_override,
    stem(Stem), not imala_exception(Stem),
    last(Last), token(Last, "ة"), previous(Last, P),
    token(P, Letter), imala_trigger(Letter).
candidate_vowel(P, "a", "R10") :-
    regular_feminine_ending, not special_feminine_ara,
    not special_feminine_ura, not feminine_lexical_override,
    stem(Stem), not imala_exception(Stem),
    last(Last), token(Last, "ة"), previous(Last, P),
    token(P, Letter), imala_blocker(Letter).
feminine_lexical_override :-
    stem(Stem), feminine_lexical_vowel(Stem, Vowel).

vowel_action(P, To, Rule, From, false) :-
    candidate_vowel(P, To, Rule), vowel(P, From), unambiguous_vowel(P, From).
% A confirmed regular feminine formation supplies independent evidence for
% imala when the source vowel is unwritten or only proposed by the vocalizer.
vowel_action(P, "e", "R09", From, false) :-
    candidate_vowel(P, "e", "R09"), regular_feminine, feminine_suffix_vowel(P, From).

vowel_action(P, "e", "definite-article", "a", false) :-
    article(unprefixed, P), feature(P, single_fatha).
vowel_action(P, "e", "definite-article", "i", false) :-
    article(unprefixed, P), feature(P, single_kasrah).
vowel_action(P, "e", "definite-article", "", false) :-
    article(unprefixed, P), feature(P, unvowelled_article).
article_initial(P) :- article(unprefixed, P).

consume_action(P, "prefixed-article-elision", false, "") :-
    article(prefixed, P), previous(P, Prior),
    feature(P, bare_mater), feature(P, no_sukoon),
    feature(Prior, single_fatha).
consume_action(P, "prefixed-article-elision", false, "") :-
    article(prefixed, P), previous(P, Prior),
    feature(P, bare_mater), feature(P, no_sukoon),
    feature(Prior, single_kasrah).
consume_action(P, "prefixed-article-elision", false, "") :-
    article(prefixed, P), previous(P, Prior),
    feature(P, bare_mater), feature(P, no_sukoon),
    feature(Prior, single_damma).

article_assimilation(Lam) :-
    article_assimilation_allowed, article(Unused85, Alif), next(Alif, Lam), token(Lam, "ل"),
    next(Lam, Sun), token(Sun, Letter), sun_letter(Letter),
    not article_shared_lam.

remove_ending_action(P, "perfect-3ms-ending") :-
    last(P), perfect_3ms, feature(P, single_fatha),
    feature(P, single_case_marker), feature(P, eligible_case_ending).
remove_ending_action(P, "nominal-case-ending") :-
    last(P), nominal_case,
    feature(P, single_case_marker), feature(P, eligible_case_ending),
    word(Word), not lexicalized_tanwin(Word).
remove_ending_action(P, "nominal-case-ending") :-
    last(P), article_nominal,
    feature(P, single_case_marker), feature(P, eligible_case_ending),
    word(Word), not lexicalized_tanwin(Word).
remove_ending_action(P, "productive-tanwin") :-
    next(P, Alif), last(Alif), token(Alif, "ا"),
    feature(P, tanwin_fath), nominal_case,
    word(Word), not lexicalized_tanwin(Word).
consume_action(Alif, "accusative-tanwin-alif", false, "") :-
    next(P, Alif), last(Alif), token(Alif, "ا"),
    feature(P, tanwin_fath), nominal_case,
    word(Word), not lexicalized_tanwin(Word).
lexicalized_tanwin("طبعا").
lexicalized_tanwin("شكرا").
lexicalized_tanwin("فعلا").
lexicalized_tanwin("تقريبا").

final_shortening(Owner, Carrier, "a", "ā") :-
    min_three_letters, last(Carrier), previous(Carrier, Owner), token(Carrier, "ا"),
    feature(Owner, single_fatha), not has_vowel_quality(Owner),
    feature(Carrier, bare_mater), not has_any_reading(Carrier).
final_shortening(Owner, Carrier, "a", "ā") :-
    min_three_letters, last(Carrier), previous(Carrier, Owner), token(Carrier, "ى"),
    feature(Owner, single_fatha), not has_vowel_quality(Owner),
    feature(Carrier, bare_mater), not has_any_reading(Carrier).
final_shortening(Owner, Carrier, "i", "ī") :-
    min_three_letters, last(Carrier), previous(Carrier, Owner), token(Carrier, "ي"),
    feature(Owner, single_kasrah), not has_vowel_quality(Owner),
    feature(Carrier, bare_mater), not has_any_reading(Carrier).
final_shortening(Owner, Carrier, "u", "ū") :-
    min_three_letters, last(Carrier), previous(Carrier, Owner), token(Carrier, "و"),
    feature(Owner, single_damma), not has_vowel_quality(Owner),
    feature(Carrier, bare_mater), not has_any_reading(Carrier).
final_shortening_plural(Owner, Waw, Alif) :-
    min_three_letters, last(Alif), previous(Alif, Waw), previous(Waw, Owner),
    token(Alif, "ا"), token(Waw, "و"),
    feature(Owner, single_damma), not has_vowel_quality(Owner),
    feature(Waw, bare_mater), feature(Alif, bare_mater),
    not has_any_reading(Alif).

% Strict CAPHI++ suffix-h-silent surface forms from Maknuune v1.0.1.
masculine_possessive_form("أخته").
masculine_possessive_form("أصابعه").
masculine_possessive_form("أصله").
masculine_possessive_form("أعطته").
masculine_possessive_form("أقده").
masculine_possessive_form("أمره").
masculine_possessive_form("أمله").
masculine_possessive_form("إجره").
masculine_possessive_form("إله").
masculine_possessive_form("إمه").
masculine_possessive_form("إنه").
masculine_possessive_form("إيده").
masculine_possessive_form("بأرضه").
masculine_possessive_form("بإيده").
masculine_possessive_form("باطه").
masculine_possessive_form("ببطنه").
masculine_possessive_form("بثمه").
masculine_possessive_form("بحاله").
masculine_possessive_form("بحسرته").
masculine_possessive_form("بحطه").
masculine_possessive_form("بخته").
masculine_possessive_form("بده").
masculine_possessive_form("بذيله").
masculine_possessive_form("براسه").
masculine_possessive_form("بطنه").
masculine_possessive_form("بعضه").
masculine_possessive_form("بعينه").
masculine_possessive_form("بلقمته").
masculine_possessive_form("بله").
masculine_possessive_form("بمحله").
masculine_possessive_form("بوجعه").
masculine_possessive_form("بوعه").
masculine_possessive_form("بيضه").
masculine_possessive_form("بيومه").
masculine_possessive_form("تحته").
masculine_possessive_form("ترابه").
masculine_possessive_form("تمنه").
masculine_possessive_form("تنه").
masculine_possessive_form("ثمه").
masculine_possessive_form("ثيابه").
masculine_possessive_form("جبينه").
masculine_possessive_form("جثمانه").
masculine_possessive_form("جلده").
masculine_possessive_form("حالته").
masculine_possessive_form("حاله").
masculine_possessive_form("حباله").
masculine_possessive_form("حسابه").
masculine_possessive_form("حسه").
masculine_possessive_form("حطه").
masculine_possessive_form("حظه").
masculine_possessive_form("حقه").
masculine_possessive_form("حواجبه").
masculine_possessive_form("حوصلته").
masculine_possessive_form("حيلته").
masculine_possessive_form("خابزه").
masculine_possessive_form("خاطره").
masculine_possessive_form("خامره").
masculine_possessive_form("خبره").
masculine_possessive_form("خشبه").
masculine_possessive_form("خطيته").
masculine_possessive_form("خلقه").
masculine_possessive_form("خميرته").
masculine_possessive_form("خيره").
masculine_possessive_form("دبساته").
masculine_possessive_form("دفنه").
masculine_possessive_form("دقه").
masculine_possessive_form("دماغه").
masculine_possessive_form("دمعته").
masculine_possessive_form("دمه").
masculine_possessive_form("ذانه").
masculine_possessive_form("ذبحه").
masculine_possessive_form("ذكره").
masculine_possessive_form("ذيله").
masculine_possessive_form("راسه").
masculine_possessive_form("راكبه").
masculine_possessive_form("رجله").
masculine_possessive_form("ريته").
masculine_possessive_form("زعله").
masculine_possessive_form("زمانه").
masculine_possessive_form("زيته").
masculine_possessive_form("ساعته").
masculine_possessive_form("سكوته").
masculine_possessive_form("سلامته").
masculine_possessive_form("سمعه").
masculine_possessive_form("سنانه").
masculine_possessive_form("شبابه").
masculine_possessive_form("شرابه").
masculine_possessive_form("شعره").
masculine_possessive_form("شلته").
masculine_possessive_form("شوره").
masculine_possessive_form("شوكه").
masculine_possessive_form("صاحبه").
masculine_possessive_form("صباحه").
masculine_possessive_form("صدره").
masculine_possessive_form("صفحته").
masculine_possessive_form("ضميره").
masculine_possessive_form("ضوه").
masculine_possessive_form("طبعه").
masculine_possessive_form("طوله").
masculine_possessive_form("طيزه").
masculine_possessive_form("ظهره").
masculine_possessive_form("عاطسه").
masculine_possessive_form("عخاطره").
masculine_possessive_form("عخده").
masculine_possessive_form("عدامره").
masculine_possessive_form("عدنه").
masculine_possessive_form("عذانه").
masculine_possessive_form("عذنبه").
masculine_possessive_form("عراسه").
masculine_possessive_form("عرقبته").
masculine_possessive_form("عشنه").
masculine_possessive_form("عشواربه").
masculine_possessive_form("عصدره").
masculine_possessive_form("عظمه").
masculine_possessive_form("عظهره").
masculine_possessive_form("عقلاته").
masculine_possessive_form("عقله").
masculine_possessive_form("عمره").
masculine_possessive_form("عمزاجه").
masculine_possessive_form("عمنه").
masculine_possessive_form("عنده").
masculine_possessive_form("عوجهه").
masculine_possessive_form("عينه").
masculine_possessive_form("عيونه").
masculine_possessive_form("غرضه").
masculine_possessive_form("غله").
masculine_possessive_form("غمره").
masculine_possessive_form("فراقه").
masculine_possessive_form("فشله").
masculine_possessive_form("فوقه").
masculine_possessive_form("قبره").
masculine_possessive_form("قده").
masculine_possessive_form("قرميته").
masculine_possessive_form("قلبه").
masculine_possessive_form("قماره").
masculine_possessive_form("قيمته").
masculine_possessive_form("كلامه").
masculine_possessive_form("كله").
masculine_possessive_form("كماته").
masculine_possessive_form("كوعه").
masculine_possessive_form("لازمه").
masculine_possessive_form("لسانه").
masculine_possessive_form("لوزه").
masculine_possessive_form("لونه").
masculine_possessive_form("ماله").
masculine_possessive_form("مجاميعه").
masculine_possessive_form("مخه").
masculine_possessive_form("مسموعياته").
masculine_possessive_form("مناخيره").
masculine_possessive_form("منه").
masculine_possessive_form("مياته").
masculine_possessive_form("نجمه").
masculine_possessive_form("نظره").
masculine_possessive_form("نعسته").
masculine_possessive_form("نفسه").
masculine_possessive_form("نومه").
masculine_possessive_form("نيعه").
masculine_possessive_form("هرله").
masculine_possessive_form("هويله").
masculine_possessive_form("وبره").
masculine_possessive_form("وجهه").
masculine_possessive_form("وطنه").
masculine_possessive_form("وحده").
masculine_possessive_form("يطسه").
masculine_possessive_form("يطلعه").
masculine_possessive_form("يومه").



consume_action(Q, "diphthong-monophthongization", false, "") :-
    vowel_action(P, Quality, "diphthong-monophthongization", From, true), next(P, Q).
consume_action(Waw, "short-o-orthographic-waw", true, "و") :-
    short_o_action(Owner, Waw, Rule, From).
consume_action(Carrier, "unstressed-final-vowel", false, "") :-
    final_shortening(Owner, Carrier, Quality, From).
consume_action(Waw, "unstressed-final-vowel", false, "") :-
    final_shortening_plural(Owner, Waw, Alif).
consume_action(Alif, "unstressed-final-vowel", false, "") :-
    final_shortening_plural(Owner, Waw, Alif).

has_vowel_quality(P) :- vowel_action(P, Quality, Rule, From, Long).
has_vowel_quality(P) :- lexical_short_e_action(P).
has_vowel_quality(P) :- short_o_action(P, Waw, Rule, From).
has_any_reading(P) :- consonant_action(P, Letter, Latin, Rule).
has_any_reading(P) :- vowel_action(P, Quality, Rule, From, Long).
has_any_reading(P) :- lexical_short_e_action(P).
has_any_reading(P) :- lexical_long_i_action(P).
has_any_reading(P) :- suffix_action(P).
has_any_reading(P) :- short_o_action(Owner, P, Rule, From).
has_any_reading(P) :- article_initial(P).
has_any_reading(P) :- article_assimilation(P).
has_any_reading(P) :- remove_ending_action(P, Rule).
pre_final_consumed(P) :- article(prefixed, P), previous(P, Prior), feature(P, bare_mater), feature(P, no_sukoon), feature(Prior, single_fatha).
pre_final_consumed(P) :- article(prefixed, P), previous(P, Prior), feature(P, bare_mater), feature(P, no_sukoon), feature(Prior, single_kasrah).
pre_final_consumed(P) :- article(prefixed, P), previous(P, Prior), feature(P, bare_mater), feature(P, no_sukoon), feature(Prior, single_damma).
pre_final_consumed(Q) :- vowel_action(P, Quality, "diphthong-monophthongization", From, true), next(P, Q).
pre_final_consumed(Waw) :- short_o_action(Owner, Waw, Rule, From).
has_any_reading(P) :- pre_final_consumed(P).
