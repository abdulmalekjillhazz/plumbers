import Service from '../models/Service.js';
import Organization from '../models/Organization.js';

/**
 * Public / Marketplace listing of active services across all listed providers.
 */
export const listMarketplaceServices = async (req, res, next) => {
  try {
    const { category, search, city, mode, page = 1, limit = 20 } = req.query;

    const filter = { active: true };
    if (category && category !== 'all') {
      filter.category = { $regex: `^${String(category).trim()}$`, $options: 'i' };
    }
    if (city) {
      filter.city = { $regex: String(city).trim(), $options: 'i' };
    }
    if (mode && ['onsite', 'remote', 'both'].includes(mode)) {
      filter.serviceMode = { $in: [mode, 'both'] };
    }
    if (search && typeof search === 'string' && search.trim()) {
      const clean = search.trim();
      filter.$or = [
        { title: { $regex: clean, $options: 'i' } },
        { category: { $regex: clean, $options: 'i' } },
        { description: { $regex: clean, $options: 'i' } },
        { tags: { $in: [new RegExp(clean, 'i')] } },
      ];
    }

    const parsedLimit = Math.min(Math.max(1, Number(limit) || 20), 50);
    const parsedPage = Math.max(1, Number(page) || 1);
    const skip = (parsedPage - 1) * parsedLimit;

    const listedOrgIds = await Organization.find({
      isListedInMarketplace: { $ne: false },
      chatEnabled: { $ne: false },
    }).distinct('_id');

    filter.organizationId = { $in: listedOrgIds };

    const [services, total, categories] = await Promise.all([
      Service.find(filter)
        .populate('organizationId', 'name category city country description chatEnabled')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parsedLimit)
        .lean(),
      Service.countDocuments(filter),
      Service.distinct('category', { active: true, organizationId: { $in: listedOrgIds } }),
    ]);

    res.json({
      success: true,
      data: {
        services,
        categories,
        pagination: {
          total,
          page: parsedPage,
          limit: parsedLimit,
          pages: Math.ceil(total / parsedLimit) || 1,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Provider-scoped list of services for the logged-in organization.
 */
export const getMyServices = async (req, res, next) => {
  try {
    const services = await Service.find({ organizationId: req.user.organizationId })
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      data: { services },
    });
  } catch (error) {
    next(error);
  }
};

export const createService = async (req, res, next) => {
  try {
    const {
      title,
      category,
      description,
      tags,
      serviceMode,
      priceMin,
      priceMax,
      currency,
      priceUnit,
      city,
      country,
    } = req.body;

    if (!title || !title.trim() || !category || !category.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Service title and category are required.',
      });
    }

    const normalizedTags = Array.isArray(tags)
      ? tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean)
      : typeof tags === 'string'
        ? tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)
        : [];

    const service = await Service.create({
      organizationId: req.user.organizationId,
      title: title.trim(),
      category: category.trim(),
      description: description ? description.trim() : '',
      tags: normalizedTags,
      serviceMode: ['onsite', 'remote', 'both'].includes(serviceMode) ? serviceMode : 'both',
      priceMin: priceMin !== undefined && priceMin !== '' ? Number(priceMin) : undefined,
      priceMax: priceMax !== undefined && priceMax !== '' ? Number(priceMax) : undefined,
      currency: currency ? currency.trim().toUpperCase() : 'USD',
      priceUnit: priceUnit ? priceUnit.trim() : 'session',
      city: city ? city.trim() : undefined,
      country: country ? country.trim() : 'BD',
      active: true,
    });

    res.status(201).json({
      success: true,
      message: 'Service added to your catalog.',
      data: { service },
    });
  } catch (error) {
    next(error);
  }
};

export const updateService = async (req, res, next) => {
  try {
    const allowed = [
      'title',
      'category',
      'description',
      'tags',
      'serviceMode',
      'priceMin',
      'priceMax',
      'currency',
      'priceUnit',
      'city',
      'country',
      'active',
    ];

    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        if (key === 'tags' && typeof req.body.tags === 'string') {
          updates.tags = req.body.tags
            .split(',')
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean);
        } else {
          updates[key] = req.body[key];
        }
      }
    }

    const service = await Service.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.user.organizationId },
      updates,
      { new: true, runValidators: true }
    );

    if (!service) {
      return res.status(404).json({ success: false, message: 'Service not found.' });
    }

    res.json({
      success: true,
      message: 'Service updated successfully.',
      data: { service },
    });
  } catch (error) {
    next(error);
  }
};

export const deleteService = async (req, res, next) => {
  try {
    const service = await Service.findOneAndDelete({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    });

    if (!service) {
      return res.status(404).json({ success: false, message: 'Service not found.' });
    }

    res.json({ success: true, message: 'Service removed from catalog.' });
  } catch (error) {
    next(error);
  }
};
