const newsService = require('./news/news.service');
const promotionService = require('./promotions/promotion.service');
const faqService = require('./faqs/faq.service');
const policyService = require('./policies/policy.service');

module.exports = {
  applyPromotion: promotionService.applyPromotion,
  getPublishedNews: () => newsService.listNews(true),
  getActiveFaqs: () => faqService.listFaqs(true),
  getAllPolicies: policyService.listPolicies
};