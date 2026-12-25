export const FILM_DURATION = 30.0;

export const CANDLE_IGNITE_TIME = 5.8;

export interface StoryCue {
  id: string;
  start: number;
  end: number;
  kicker?: string;
  headline: string;
  subline?: string;
  placement: 'lower' | 'upper';
}

export const STORY_CUES: StoryCue[] = [
  {
    id: 'act-1',
    start: 0.6,
    end: 5.2,
    headline: 'Có những đêm đông thật dài,',
    subline: 'khi bầu trời chỉ còn tuyết rơi và khoảng lặng.',
    placement: 'lower',
  },
  {
    id: 'act-2',
    start: 6.3,
    end: 11.4,
    headline: 'Giữa thế giới rộng lớn của Sky,',
    subline: 'chúng mình đã thắp sáng ngọn nến của nhau.',
    placement: 'lower',
  },
  {
    id: 'act-3',
    start: 12.1,
    end: 17.8,
    headline: 'Cảm ơn bạn vì những chuyến bay nắm tay qua mây,',
    subline: 'khiến khoảng cách đến Việt Nam trở nên thật gần.',
    placement: 'lower',
  },
  {
    id: 'act-4',
    start: 18.5,
    end: 23.9,
    headline: 'Chúc Quỳnh Ngô một mùa Giáng Sinh thật rộn ràng,',
    subline: 'ấm áp tiếng cười và đầy ắp những phép màu nhỏ bé.',
    placement: 'lower',
  },
];

export const FINALE_CONTENT = {
  kicker: 'Gửi tặng Quỳnh Ngô · Giáng Sinh 2026',
  title: 'Giáng Sinh An Lành!',
  message:
    'Mong tình bạn của chúng mình sẽ luôn sáng mãi qua thật nhiều mùa đông nữa — cùng nhau bay thật cao và thật lâu nhé.',
  signature: 'Từ người bạn Sky của bạn',
};

export const OPENING_CONTENT = {
  kicker: 'Một lá thư nhỏ từ bầu trời Sky',
  title: 'Gửi Quỳnh Ngô',
  cta: 'Mở thư',
  hint: '30 giây · Nên bật âm thanh',
};

export const FULL_LETTER = {
  salutation: 'Quỳnh Ngô thân mến,',
  paragraphs: [
    'Chúc bạn một mùa Giáng Sinh thật vui vẻ, rộn ràng tiếng cười và thật nhiều hơi ấm bên những người thân yêu!',
    'Đôi khi mình vẫn thấy thật kỳ diệu khi nghĩ về cách chúng mình gặp nhau — giữa hàng ngàn người trong thế giới của Sky: Children of the Light, chỉ từ một ngọn nến nhỏ được thắp lên mà chúng mình lại có thể trở thành những người bạn thân thiết đến thế.',
    'Cảm ơn bạn vì tất cả những chuyến bay cùng nhau qua biển mây, những tràng cười bất ngờ và cả nguồn năng lượng dịu dàng mà bạn mang đến từ tận Việt Nam. Dù ở xa nhau, chỉ cần gặp nhau dưới bầu trời ấy là mọi khoảng cách dường như tan biến hết.',
    'Mình thật sự trân trọng tình bạn này và mong rằng chúng mình sẽ còn đồng hành với nhau qua thật nhiều mùa đông, nhiều mùa lễ hội và thật nhiều năm nữa. Chúc bạn luôn mạnh khỏe, bình an, lúc nào cũng tươi sáng như chính ánh sáng của bạn vậy.',
  ],
  closingWish: 'Giáng Sinh an lành và thật nhiều niềm vui nhé, Quỳnh Ngô!',
  signOff: 'Người bạn Sky của bạn',
  dateLabel: 'Mùa đông, 2026',
};

export const CHAPTER_MARKS = [
  {time: 0, label: 'Đêm đông'},
  {time: 5.8, label: 'Thắp nến'},
  {time: 11.8, label: 'Bay cùng nhau'},
  {time: 18.2, label: 'Mùa lễ hội'},
  {time: 24.4, label: 'Lời chúc'},
];
