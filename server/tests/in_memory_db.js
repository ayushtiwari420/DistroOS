import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../src/modules/users/user.model.js';
import Product from '../src/modules/products/product.model.js';
import Order from '../src/modules/orders/order.model.js';
import Credit from '../src/modules/credit/credit.model.js';
import AuditLog from '../src/modules/audit/audit.model.js';

function matchesFilter(doc, filter = {}) {
  if (!filter || Object.keys(filter).length === 0) return true;

  for (const [key, val] of Object.entries(filter)) {
    if (key === '$or' && Array.isArray(val)) {
      if (!val.some((subFilter) => matchesFilter(doc, subFilter))) return false;
      continue;
    }
    if (key === '$expr' && typeof val === 'object') {
      if (val.$or && Array.isArray(val.$or)) {
        const anyPass = val.$or.some((subExpr) => {
          if (subExpr.$eq) {
            const [k, expected] = subExpr.$eq;
            const actual = k === '$creditLimit' ? (doc.creditLimit || 0) : doc[k.replace('$', '')];
            return actual === expected;
          }
          if (subExpr.$lte) {
            const [left, right] = subExpr.$lte;
            let leftVal = left;
            if (typeof left === 'object' && left.$add) {
              const [k1, k2] = left.$add;
              const v1 = k1 === '$currentDue' ? (doc.currentDue || 0) : Number(k1);
              const v2 = typeof k2 === 'number' ? k2 : (doc[k2.replace('$', '')] || 0);
              leftVal = v1 + v2;
            }
            const rightVal = right === '$creditLimit' ? (doc.creditLimit || 0) : Number(right);
            return leftVal <= rightVal;
          }
          return false;
        });
        if (!anyPass) return false;
      }
      continue;
    }

    const docVal = doc[key];
    if (val && typeof val === 'object' && !(val instanceof RegExp) && !(val instanceof mongoose.Types.ObjectId)) {
      if (val.$in && Array.isArray(val.$in)) {
        const docValStr = docVal?._id ? docVal._id.toString() : docVal?.toString();
        const inMatch = val.$in.some((item) => {
          const itemStr = item?._id ? item._id.toString() : item?.toString();
          return itemStr === docValStr;
        });
        if (!inMatch) return false;
      }
      if (val.$ne !== undefined) {
        const docValStr = docVal?._id ? docVal._id.toString() : docVal?.toString();
        const neStr = val.$ne?._id ? val.$ne._id.toString() : val.$ne?.toString();
        if (docValStr === neStr) return false;
      }
      if (val.$gte !== undefined && !(Number(docVal) >= Number(val.$gte))) return false;
      if (val.$lte !== undefined && !(Number(docVal) <= Number(val.$lte))) return false;
      if (val.$regex) {
        const re = new RegExp(val.$regex, val.$options || '');
        if (!re.test(String(docVal || ''))) return false;
      }
    } else if (val !== undefined) {
      const docValStr = docVal?._id ? docVal._id.toString() : docVal?.toString();
      const targetStr = val?._id ? val._id.toString() : val?.toString();
      if (docValStr !== targetStr) return false;
    }
  }
  return true;
}

function applyUpdate(doc, update) {
  if (update.$set) {
    for (const [k, v] of Object.entries(update.$set)) {
      doc[k] = v;
    }
  }
  if (update.$inc) {
    for (const [k, v] of Object.entries(update.$inc)) {
      doc[k] = (doc[k] || 0) + Number(v);
    }
  }
  for (const [k, v] of Object.entries(update)) {
    if (!k.startsWith('$')) {
      doc[k] = v;
    }
  }
  doc.updatedAt = new Date();
}

function wrapDocument(raw, collectionName, dbInstance) {
  if (!raw) return null;
  const doc = { ...raw };

  doc.toObject = () => ({ ...doc });
  doc.toJSON = () => ({ ...doc });
  doc.toString = () => doc._id?.toString() || '';
  doc.populate = async function () { return this; };
  if (collectionName === 'users') {
    doc.comparePassword = async function (candidatePassword) {
      if (!this.password) return false;
      if (typeof this.password === 'string' && this.password.startsWith('$2')) {
        return bcrypt.compare(candidatePassword, this.password);
      }
      return candidatePassword === this.password;
    };
  }
  if (collectionName === 'credits' && !doc.transactions) {
    doc.transactions = [];
  }

  doc.save = async function () {
    // Order-specific pre-save hook emulation
    if (collectionName === 'orders') {
      if (!this.orderNumber) {
        const timestamp = Date.now().toString().slice(-6);
        const randomSuffix = Math.floor(1000 + Math.random() * 9000);
        this.orderNumber = `ORD-${timestamp}-${randomSuffix}`;
      }
      this.balanceDue = Math.max(0, (this.totalAmount || 0) - (this.amountPaid || 0));
      if (this.balanceDue === 0) {
        this.paymentStatus = 'paid';
      } else if (this.amountPaid > 0) {
        this.paymentStatus = 'partial';
      } else {
        this.paymentStatus = 'unpaid';
      }
    }

    this.updatedAt = new Date();
    const index = dbInstance[collectionName].findIndex((d) => d._id.toString() === this._id.toString());
    if (index >= 0) {
      dbInstance[collectionName][index] = { ...this };
    } else {
      dbInstance[collectionName].push({ ...this });
    }
    return wrapDocument(this, collectionName, dbInstance);
  };

  return doc;
}

class QueryChain {
  constructor(execFn, dbInstance) {
    this.execFn = execFn;
    this.db = dbInstance;
    this.modifiers = [];
  }

  lean() {
    this.modifiers.push((docs) => {
      if (!docs) return docs;
      if (Array.isArray(docs)) {
        return docs.map((d) => (d && d.toObject ? d.toObject() : (typeof d === 'object' ? { ...d } : d)));
      }
      return docs && docs.toObject ? docs.toObject() : (typeof docs === 'object' ? { ...docs } : docs);
    });
    return this;
  }

  select(fields) {
    this.modifiers.push((docs) => {
      // Pass-through for in-memory assertions
      return docs;
    });
    return this;
  }

  sort(sortObj) {
    this.modifiers.push((docs) => {
      if (!Array.isArray(docs)) return docs;
      const [field, dir] = Object.entries(sortObj)[0] || [];
      if (!field) return docs;
      return [...docs].sort((a, b) => {
        const va = a[field];
        const vb = b[field];
        if (va < vb) return dir === 1 ? -1 : 1;
        if (va > vb) return dir === 1 ? 1 : -1;
        return 0;
      });
    });
    return this;
  }

  skip(n) {
    this.modifiers.push((docs) => (Array.isArray(docs) ? docs.slice(n) : docs));
    return this;
  }

  limit(n) {
    this.modifiers.push((docs) => (Array.isArray(docs) ? docs.slice(0, n) : docs));
    return this;
  }

  populate(field, select) {
    this.modifiers.push((docs) => {
      const populateItem = (doc) => {
        if (!doc) return doc;
        const copy = { ...doc };
        if (field === 'retailer' && copy.retailer) {
          const rId = copy.retailer._id ? copy.retailer._id.toString() : copy.retailer.toString();
          copy.retailer = this.db.users.find((u) => u._id.toString() === rId) || copy.retailer;
        }
        if (field === 'salesman' && copy.salesman) {
          const sId = copy.salesman._id ? copy.salesman._id.toString() : copy.salesman.toString();
          copy.salesman = this.db.users.find((u) => u._id.toString() === sId) || copy.salesman;
        }
        if (field === 'wholesaler' && copy.wholesaler) {
          const wId = copy.wholesaler._id ? copy.wholesaler._id.toString() : copy.wholesaler.toString();
          copy.wholesaler = this.db.users.find((u) => u._id.toString() === wId) || copy.wholesaler;
        }
        if (field === 'items.product' && Array.isArray(copy.items)) {
          copy.items = copy.items.map((it) => {
            const pId = it.product?._id ? it.product._id.toString() : it.product?.toString();
            return {
              ...it,
              product: this.db.products.find((p) => p._id.toString() === pId) || it.product,
            };
          });
        }
        if (field === 'user' && copy.user) {
          const uId = copy.user._id ? copy.user._id.toString() : copy.user.toString();
          copy.user = this.db.users.find((u) => u._id.toString() === uId) || copy.user;
        }
        return copy;
      };

      if (Array.isArray(docs)) {
        return docs.map(populateItem);
      }
      return populateItem(docs);
    });
    return this;
  }

  then(resolve, reject) {
    try {
      let result = this.execFn();
      for (const mod of this.modifiers) {
        result = mod(result);
      }
      resolve(result);
    } catch (err) {
      if (reject) reject(err);
      else throw err;
    }
  }

  catch(reject) {
    return this.then((res) => res, reject);
  }
}

export class InMemoryTestDb {
  constructor() {
    this.users = [];
    this.products = [];
    this.orders = [];
    this.credits = [];
    this.auditLogs = [];
    this.originals = new Map();
  }

  reset() {
    this.users = [];
    this.products = [];
    this.orders = [];
    this.credits = [];
    this.auditLogs = [];
  }

  install() {
    const bindModel = (model, collectionName) => {
      const orig = {
        find: model.find,
        findOne: model.findOne,
        findById: model.findById,
        create: model.create,
        findOneAndUpdate: model.findOneAndUpdate,
        findByIdAndUpdate: model.findByIdAndUpdate,
        countDocuments: model.countDocuments,
        aggregate: model.aggregate,
      };
      this.originals.set(model, orig);

      model.find = (filter = {}) => {
        return new QueryChain(() => {
          const matches = this[collectionName].filter((d) => matchesFilter(d, filter));
          return matches.map((d) => wrapDocument(d, collectionName, this));
        }, this);
      };

      model.findOne = (filter = {}) => {
        return new QueryChain(() => {
          const match = this[collectionName].find((d) => matchesFilter(d, filter));
          return match ? wrapDocument(match, collectionName, this) : null;
        }, this);
      };

      model.findById = (id) => {
        return new QueryChain(() => {
          const idStr = id?._id ? id._id.toString() : id?.toString();
          const match = this[collectionName].find((d) => d._id.toString() === idStr);
          return match ? wrapDocument(match, collectionName, this) : null;
        }, this);
      };

      model.create = async (...args) => {
        const docsToCreate = Array.isArray(args[0]) ? args[0] : (args.length > 1 ? args : [args[0]]);
        const created = [];
        for (const data of docsToCreate) {
          const newDoc = {
            _id: data._id || new mongoose.Types.ObjectId(),
            ...data,
            createdAt: data.createdAt || new Date(),
            updatedAt: data.updatedAt || new Date(),
          };
          if (collectionName === 'users' && newDoc.password) {
            if (typeof newDoc.password === 'string' && !newDoc.password.startsWith('$2')) {
              newDoc.password = bcrypt.hashSync(newDoc.password, 10);
            }
          }
          if (collectionName === 'orders' && !newDoc.orderNumber) {
            const timestamp = Date.now().toString().slice(-6);
            const randomSuffix = Math.floor(1000 + Math.random() * 9000);
            newDoc.orderNumber = `ORD-${timestamp}-${randomSuffix}`;
          }
          if (collectionName === 'orders') {
            newDoc.balanceDue = Math.max(0, (newDoc.totalAmount || 0) - (newDoc.amountPaid || 0));
            newDoc.paymentStatus = newDoc.balanceDue === 0 ? 'paid' : (newDoc.amountPaid > 0 ? 'partial' : 'unpaid');
          }
          if (collectionName === 'credit' && !newDoc.transactions) {
            newDoc.transactions = [];
          }
          this[collectionName].push(newDoc);
          created.push(wrapDocument(newDoc, collectionName, this));
        }
        return Array.isArray(args[0]) ? created : created[0];
      };

      model.findOneAndUpdate = async (filter, update, options = {}) => {
        const doc = this[collectionName].find((d) => matchesFilter(d, filter));
        if (!doc) {
          if (options.upsert) {
            const newDoc = {
              _id: new mongoose.Types.ObjectId(),
              ...filter,
              createdAt: new Date(),
              updatedAt: new Date(),
            };
            applyUpdate(newDoc, update);
            this[collectionName].push(newDoc);
            return wrapDocument(newDoc, collectionName, this);
          }
          return null;
        }
        applyUpdate(doc, update);
        return wrapDocument(doc, collectionName, this);
      };

      model.findByIdAndUpdate = async (id, update, options = {}) => {
        const idStr = id?._id ? id._id.toString() : id?.toString();
        const doc = this[collectionName].find((d) => d._id.toString() === idStr);
        if (!doc) return null;
        applyUpdate(doc, update);
        return wrapDocument(doc, collectionName, this);
      };

      model.countDocuments = async (filter = {}) => {
        return this[collectionName].filter((d) => matchesFilter(d, filter)).length;
      };

      model.aggregate = async (pipeline = []) => {
        const getPathVal = (obj, path) => {
          if (!obj || !path) return undefined;
          const clean = path.startsWith('$') ? path.slice(1) : path;
          const parts = clean.split('.');
          let cur = obj;
          for (const part of parts) {
            if (cur === null || cur === undefined) return undefined;
            cur = cur[part];
          }
          return cur;
        };

        let results = [...this[collectionName]];
        for (const stage of pipeline) {
          if (stage.$match) {
            results = results.filter((d) => matchesFilter(d, stage.$match));
          }
          if (stage.$unwind) {
            const p = typeof stage.$unwind === 'string' ? stage.$unwind : stage.$unwind.path;
            const clean = p.startsWith('$') ? p.slice(1) : p;
            const unwound = [];
            for (const doc of results) {
              const arr = getPathVal(doc, clean);
              if (Array.isArray(arr) && arr.length > 0) {
                for (const el of arr) {
                  unwound.push({ ...doc, [clean]: el });
                }
              }
            }
            results = unwound;
          }
          if (stage.$group) {
            const groupKey = stage.$group._id;
            const groups = new Map();
            for (const item of results) {
              let k = null;
              if (groupKey && typeof groupKey === 'string' && groupKey.startsWith('$')) {
                k = getPathVal(item, groupKey);
              } else if (groupKey && typeof groupKey === 'object') {
                k = Object.fromEntries(
                  Object.entries(groupKey).map(([prop, expr]) => [
                    prop,
                    typeof expr === 'string' && expr.startsWith('$') ? getPathVal(item, expr) : expr,
                  ])
                );
              }
              const kStr = k?._id ? k._id.toString() : (typeof k === 'object' && k !== null ? JSON.stringify(k) : (k !== null && k !== undefined ? k.toString() : 'null'));
              if (!groups.has(kStr)) groups.set(kStr, { rawKey: k, items: [] });
              groups.get(kStr).items.push(item);
            }

            results = Array.from(groups.values()).map(({ rawKey, items }) => {
              const res = { _id: rawKey };
              for (const [prop, expr] of Object.entries(stage.$group)) {
                if (prop === '_id') continue;
                if (expr.$sum) {
                  if (typeof expr.$sum === 'number') {
                    res[prop] = items.length * expr.$sum;
                  } else if (typeof expr.$sum === 'string' && expr.$sum.startsWith('$')) {
                    res[prop] = items.reduce((s, it) => s + Number(getPathVal(it, expr.$sum) || 0), 0);
                  } else if (expr.$sum.$cond) {
                    const [cond, ifTrue, ifFalse] = expr.$sum.$cond;
                    let sum = 0;
                    for (const it of items) {
                      let pass = false;
                      if (cond.$eq) {
                        const [f, val] = cond.$eq;
                        const actual = getPathVal(it, f);
                        pass = (actual?._id ? actual._id.toString() : actual?.toString()) === (val?._id ? val._id.toString() : val?.toString());
                      }
                      sum += pass
                        ? (typeof ifTrue === 'number' ? ifTrue : (Number(getPathVal(it, ifTrue)) || 0))
                        : (typeof ifFalse === 'number' ? ifFalse : 0);
                    }
                    res[prop] = sum;
                  }
                }
                if (expr.$max) {
                  const vals = items.map((it) => getPathVal(it, expr.$max)).filter((v) => v !== undefined && v !== null);
                  res[prop] = vals.length > 0 ? vals.sort((a, b) => (new Date(b) - new Date(a)))[0] : null;
                }
                if (expr.$min) {
                  const vals = items.map((it) => getPathVal(it, expr.$min)).filter((v) => v !== undefined && v !== null);
                  res[prop] = vals.length > 0 ? vals.sort((a, b) => (new Date(a) - new Date(b)))[0] : null;
                }
                if (expr.$push) {
                  res[prop] = items.map((it) => getPathVal(it, expr.$push)).filter((v) => v !== undefined);
                }
                if (expr.$first) {
                  res[prop] = items.length > 0 ? getPathVal(items[0], expr.$first) : undefined;
                }
                if (expr.$last) {
                  res[prop] = items.length > 0 ? getPathVal(items[items.length - 1], expr.$last) : undefined;
                }
                if (expr.$avg) {
                  const vals = items.map((it) => Number(getPathVal(it, expr.$avg) || 0));
                  res[prop] = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
                }
              }
              return res;
            });
          }
          if (stage.$sort) {
            const [field, dir] = Object.entries(stage.$sort)[0] || [];
            if (field) {
              results.sort((a, b) => {
                const va = getPathVal(a, field);
                const vb = getPathVal(b, field);
                if (va < vb) return dir === 1 ? -1 : 1;
                if (va > vb) return dir === 1 ? 1 : -1;
                return 0;
              });
            }
          }
          if (typeof stage.$limit === 'number') {
            results = results.slice(0, stage.$limit);
          }
        }
        return results;
      };
    };

    bindModel(User, 'users');
    bindModel(Product, 'products');
    bindModel(Order, 'orders');
    bindModel(Credit, 'credits');
    bindModel(AuditLog, 'auditLogs');
  }

  uninstall() {
    for (const [model, orig] of this.originals.entries()) {
      Object.assign(model, orig);
    }
    this.originals.clear();
  }
}
