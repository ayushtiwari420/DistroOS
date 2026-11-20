import * as auditService from './audit.service.js'

export const getAuditLogs = async (req, res, next) => {
  try {
    const wholesalerId = req.user.role === 'admin' ? req.query.wholesalerId : req.user.id
    const result = await auditService.getAuditLogs(wholesalerId, req.query)
    return res.status(200).json({ success: true, ...result })
  } catch (err) { next(err) }
}
