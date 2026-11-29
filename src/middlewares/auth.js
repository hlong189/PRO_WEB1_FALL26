'use strict';
const express = require('express');

const requireAdmin = (req, res, next) => {
  req.user = { id: 1, full_name: 'Admin', role: 'admin' };
  next();
};

module.exports = { requireAdmin };
