const session = require('express-session');
const { db } = require('./firebase');

class FirestoreSessionStore extends session.Store {
    constructor() {
        super();
        this.collection = db.collection('penzawa_sessions');
    }

    getExpiration(sessionData) {
        const expires = sessionData?.cookie?.expires;

        if (expires) {
            return new Date(expires);
        }

        const maxAge = sessionData?.cookie?.originalMaxAge;

        return new Date(
            Date.now() + (Number(maxAge) || 2 * 60 * 60 * 1000)
        );
    }

    get(sid, callback) {
        this.collection.doc(sid).get()
            .then((doc) => {
                if (!doc.exists) {
                    return callback(null, null);
                }

                const data = doc.data();

                if (
                    !data.expiresAt ||
                    data.expiresAt.toDate() <= new Date()
                ) {
                    return this.destroy(sid, (error) => {
                        callback(error || null, null);
                    });
                }

                callback(null, data.session);
            })
            .catch(callback);
    }

    set(sid, sessionData, callback = () => {}) {
        const expiresAt = this.getExpiration(sessionData);

        if (expiresAt <= new Date()) {
            return this.destroy(sid, callback);
        }

        this.collection.doc(sid).set({
            session: JSON.parse(JSON.stringify(sessionData)),
            expiresAt
        })
            .then(() => callback(null))
            .catch(callback);
    }

    touch(sid, sessionData, callback = () => {}) {
        const expiresAt = this.getExpiration(sessionData);

        if (expiresAt <= new Date()) {
            return this.destroy(sid, callback);
        }

        this.collection.doc(sid).update({
            expiresAt
        })
            .then(() => callback(null))
            .catch(callback);
    }

    destroy(sid, callback = () => {}) {
        this.collection.doc(sid).delete()
            .then(() => callback(null))
            .catch(callback);
    }
}

module.exports = FirestoreSessionStore;

