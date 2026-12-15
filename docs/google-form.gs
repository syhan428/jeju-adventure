/**
 * 제주 여행 경험 설문 → 구글폼 만들기 (docs/설문지.md 기준)
 *
 * 사용법
 * 1. https://script.google.com 에서 [새 프로젝트]
 * 2. 이 파일 내용을 전부 붙여 넣고 저장
 * 3. 함수 createJejuSurvey 를 선택하고 [실행] → 구글 계정 권한 허용
 * 4. [실행 로그]에 나온 응답 링크·수정 링크·응답 시트 링크를 확인
 *
 * 구글폼에서 지원하지 않는 것
 * - "특별히 없다"를 고르면 다른 보기를 자동으로 해제하는 기능 (survey.html에만 있음)
 */
function createJejuSurvey() {
  const form = FormApp.create('제주 여행 경험 설문');
  form
    .setDescription('제주 여행 경험을 알아보는 설문입니다.\n총 10문항이며 3분 정도 걸립니다. 응답은 익명으로 처리되고 서비스 기획에만 사용합니다.')
    .setCollectEmail(false)
    .setProgressBar(true)
    .setShowLinkToRespondAgain(false)
    .setConfirmationMessage('응답해 주셔서 감사합니다. 보내 주신 의견은 제주 여행을 더 편하게 만드는 데 쓰일게요.');

  const atMost2 = FormApp.createCheckboxValidation()
    .setHelpText('최대 2개까지 고를 수 있어요.')
    .requireSelectAtMost(2)
    .build();

  // 기본 정보
  form.addSectionHeaderItem().setTitle('기본 정보');

  form.addMultipleChoiceItem()
    .setTitle('1. 연령대를 골라 주세요.')
    .setChoiceValues(['10대', '20대', '30대', '40대', '50대 이상'])
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('2. 지금까지 제주 여행을 몇 번 했나요?')
    .setHelpText('이번 여행을 포함해 주세요.')
    .setChoiceValues(['1번', '2~3번', '4번 이상'])
    .setRequired(true);

  // 여행 경험
  form.addPageBreakItem().setTitle('여행 경험');

  form.addCheckboxItem()
    .setTitle('3. 제주 여행 중 불편했던 점을 골라 주세요.')
    .setHelpText('최대 2개까지 고를 수 있어요.')
    .setChoiceValues(['대중교통 이용', '주차', '장소 사이의 긴 이동 시간', '날씨 변화로 일정이 바뀜',
      '식당 고르기', '가 볼 곳 정보 찾기', '혼잡과 대기', '비용', '특별히 불편한 점은 없었다'])
    .showOtherOption(true)
    .setValidation(atMost2)
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('4. 여행 중 주로 무엇으로 이동하나요?')
    .setChoiceValues(['렌터카', '버스 등 대중교통', '택시', '투어 버스 (패키지 포함)', '자전거', '도보'])
    .showOtherOption(true)
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('5. 날씨(비, 바람, 안개 등) 때문에 여행 일정을 바꾼 적이 있나요?')
    .setChoiceValues(['자주 있다', '가끔 있다', '없다'])
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('6. 여행 일정은 주로 언제 정하나요?')
    .setChoiceValues(['출발 전에 모두 정한다', '출발 전에 큰 틀만 정하고, 세부는 현지에서 정한다',
      '그날 아침에 정한다', '정하지 않고 즉흥으로 다닌다'])
    .setRequired(true);

  form.addCheckboxItem()
    .setTitle('7. 여행 정보는 주로 어디서 찾나요?')
    .setHelpText('최대 2개까지 고를 수 있어요.')
    .setChoiceValues(['포털 검색 (블로그 등)', 'SNS (인스타그램 등)', '유튜브', '여행 앱', '지인 추천'])
    .showOtherOption(true)
    .setValidation(atMost2)
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('8. 여행 정보를 찾을 때 가장 어려운 점은 무엇인가요?')
    .setChoiceValues(['정보가 너무 많아서 고르기 어렵다', '광고인지 실제 후기인지 구별하기 어렵다',
      '최신 정보인지 알 수 없다 (휴무, 폐업 등)', '현지인만 아는 정보를 찾기 어렵다',
      '장소 사이의 거리와 동선을 파악하기 어렵다', '특별히 어려운 점은 없다'])
    .showOtherOption(true)
    .setRequired(true);

  form.addCheckboxItem()
    .setTitle('9. 제주 여행 중 있었으면 좋겠다고 느낀 기능을 골라 주세요.')
    .setHelpText('최대 2개까지 고를 수 있어요.')
    .setChoiceValues(['그날 날씨에 맞춘 코스 추천', '현지인이 추천하는 식당', '실시간 혼잡도', '동선 짜기',
      '방문 기록 남기기', '스탬프 모으기', '게임처럼 즐기며 여행하기', '특별히 없다'])
    .showOtherOption(true)
    .setValidation(atMost2)
    .setRequired(true);

  // 자유 의견
  form.addPageBreakItem().setTitle('자유 의견');

  form.addParagraphTextItem()
    .setTitle('10. 제주 여행 중 불편했던 경험이 있다면, 어떤 상황이었는지 자유롭게 적어 주세요.')
    .setHelpText('없으면 비워 두셔도 됩니다.')
    .setValidation(FormApp.createParagraphTextValidation()
      .setHelpText('500자 이내로 적어 주세요.')
      .requireTextLengthLessThanOrEqualTo(500)
      .build())
    .setRequired(false);

  // 응답이 모일 구글 시트
  const sheet = SpreadsheetApp.create('제주 여행 경험 설문 (응답)');
  form.setDestination(FormApp.DestinationType.SPREADSHEET, sheet.getId());

  // 새로 만든 폼이 '게시 안 됨' 상태로 생기는 경우를 대비
  if (typeof form.setPublished === 'function') form.setPublished(true);
  if (typeof form.setAcceptingResponses === 'function') form.setAcceptingResponses(true);

  Logger.log('응답 링크(배포용): ' + form.getPublishedUrl());
  Logger.log('수정 링크: ' + form.getEditUrl());
  Logger.log('응답 시트: ' + sheet.getUrl());
}
