(function (global) {
  if (!global.com || !global.com.zeevbelkin || !global.com.zeevbelkin.utils) {
    return;
  }

  const utils = global.com.zeevbelkin.utils;

  utils.extend("com.zeevbelkin.utils", {
    uses_mod: function () {
      return null;
    },
    debug: {
      enabled: false,
      write: function () {
        return null;
      }
    }
  });
})(window);
