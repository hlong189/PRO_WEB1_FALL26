
const Joi = require('joi');

const ticketIdSchema = Joi.object({
    id: Joi.number().integer().positive().required()
});

module.exports = {
    ticketIdSchema
};
